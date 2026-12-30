// Deals with a secret merchant and the chests handed in for silver: once, all or nothing. They commit, so they need the
// throwaway copy of the schema named by MCGAME_TEST_SCRATCH_DB_URL.
package postgres

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"mcgame-server/internal/application/merchants"
	"mcgame-server/internal/application/quest"
	"mcgame-server/internal/domain/grant"
	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/domain/pet"
)

const (
	merchantItem = 1385
	ownedTotals  = `select w.gold * 1000000 + w.money
		+ (select coalesce(sum(stack_count), 0) * 7 from player.character_items where character_id = $1)
		+ (select count(*) * 100 from player.character_pets where character_id = $1)
		+ (select count(*) * 1000 from player.merchant_finds where character_id = $1)
		+ (select coalesce(sum(done), 0) * 10000 from player.character_daily_counts where character_id = $1)
		from player.character_wallet w where w.character_id = $1`
)

func seedRich(t *testing.T, ctx context.Context, db *Database, name string, gold int64) int64 {
	t.Helper()
	who := seedOtherAccount(t, ctx, db, fmt.Sprintf("%s_%d", name, time.Now().UnixNano()))
	queryInt(t, ctx, db, `insert into player.character_wallet (character_id, gold) values ($1, $2)
		on conflict (character_id) do update set gold = excluded.gold returning gold`, who, gold)
	return who
}

func merchantGoods() []*item.Item {
	it := item.NewItem(0, merchantItem, item.ItemTypeConsumable, item.SlotTypeBag, 1)
	it.StackCount, it.IsBound = 1, true
	return []*item.Item{it}
}

func merchantPet(who int64) *pet.Pet {
	return &pet.Pet{CharacterID: who, TemplateID: 447, Name: "zz", Level: 1, GrowRate: 1.5, Property: map[string]interface{}{}}
}

func breakTable(t *testing.T, ctx context.Context, db *Database, table string, call func() error) error {
	t.Helper()
	for _, sql := range []string{
		`create or replace function public.zz_break() returns trigger language plpgsql as $$ begin raise exception 'broken on purpose'; end $$`,
		"create trigger zz_break after insert or update or delete on " + table + " for each row execute function public.zz_break()",
	} {
		if _, err := db.pool.Exec(ctx, sql); err != nil {
			t.Fatal(err)
		}
	}
	err := call()
	if _, dropErr := db.pool.Exec(ctx, "drop trigger zz_break on "+table); dropErr != nil {
		t.Fatal(dropErr)
	}
	return err
}

func atOnce(call func() error) (done int32) {
	var count atomic.Int32
	var wait sync.WaitGroup
	for range 50 {
		wait.Go(func() {
			if call() == nil {
				count.Add(1)
			}
		})
	}
	wait.Wait()
	return count.Load()
}

func TestFindMerchant_FiftyEqualCallsPayOnce(t *testing.T) {
	ctx, db := scratchDB(t)
	repo := NewMerchantRepository(db)
	who := seedRich(t, ctx, db, "zz_find", 1000)
	find := merchants.Find{Reference: fmt.Sprintf("62-%d", who), CharacterID: who, NPCID: 62, Choice: "pet", Gold: 200}
	if done := atOnce(func() error { return repo.FindMerchant(ctx, find, nil, merchantPet(who)) }); done != 1 {
		t.Fatalf("paid %d times", done)
	}
	if err := repo.FindMerchant(ctx, find, nil, merchantPet(who)); !errors.Is(err, merchants.ErrFound) {
		t.Fatalf("again: %v", err)
	}
	if gold := queryInt(t, ctx, db, "select gold from player.character_wallet where character_id = $1", who); gold != 800 {
		t.Fatalf("gold %d", gold)
	}
	if pets := queryInt(t, ctx, db, "select count(*) from player.character_pets where character_id = $1", who); pets != 1 {
		t.Fatalf("%d pets", pets)
	}
	if rows := queryInt(t, ctx, db, `select count(*) from player.currency_ledger l join player.merchant_finds f on l.reason = 'merchant:' || f.id
		where f.character_id = $1 and l.character_id = $1 and l.currency = 'gold' and l.delta = -200`, who); rows != 1 {
		t.Fatalf("%d ledger rows", rows)
	}
}

func TestFindMerchant_AFailureAtAnyStepChangesNothing(t *testing.T) {
	ctx, db := scratchDB(t)
	repo := NewMerchantRepository(db)
	who := seedRich(t, ctx, db, "zz_find_fail", 200)
	book := func() error {
		return repo.FindMerchant(ctx, merchants.Find{Reference: fmt.Sprintf("63-%d", who), CharacterID: who, NPCID: 63, Choice: "book", Gold: 80}, merchantGoods(), nil)
	}
	onePet := func() error {
		return repo.FindMerchant(ctx, merchants.Find{Reference: fmt.Sprintf("64-%d", who), CharacterID: who, NPCID: 64, Choice: "pet", Gold: 120}, nil, merchantPet(who))
	}
	for table, call := range map[string]func() error{
		"player.merchant_finds": book, "player.character_wallet": book, "player.currency_ledger": book, "player.character_items": book,
		"player.item_ledger": book, "player.character_pets": onePet,
	} {
		before := queryInt(t, ctx, db, ownedTotals, who)
		if err := breakTable(t, ctx, db, table, call); err == nil {
			t.Fatalf("%s: the failure was not reported", table)
		}
		if after := queryInt(t, ctx, db, ownedTotals, who); after != before {
			t.Fatalf("%s: from %d to %d", table, before, after)
		}
	}
	if err := errors.Join(book(), onePet()); err != nil {
		t.Fatalf("after the failures: %v", err)
	}
	poor := merchants.Find{Reference: fmt.Sprintf("65-%d", who), CharacterID: who, NPCID: 65, Choice: "book", Gold: 1}
	if err := repo.FindMerchant(ctx, poor, merchantGoods(), nil); !errors.Is(err, grant.ErrTooPoor) {
		t.Fatalf("without gold: %v", err)
	}
}

func seedChest(t *testing.T, ctx context.Context, db *Database, who int64, count int) quest.HandIn {
	t.Helper()
	id := queryInt(t, ctx, db, `insert into player.character_items (character_id, template_id, item_type, slot_type, slot_index, stack_count)
		values ($1, $2, 1, 0, 3, $3) returning id`, who, merchantItem, count)
	return quest.HandIn{CharacterID: who, QuestID: 1863, ItemID: id, TemplateID: merchantItem, Money: 100000, Day: time.Now(), Kind: "quest_1863", Most: 5}
}

func TestHandIn_FiveADayAlsoAtOnce(t *testing.T) {
	ctx, db := scratchDB(t)
	repo := NewHandInRepository(db)
	who := seedRich(t, ctx, db, "zz_chest", 0)
	handIn := seedChest(t, ctx, db, who, 8)
	if done := atOnce(func() error { return repo.HandInForSilver(ctx, handIn) }); done != 5 {
		t.Fatalf("handed in %d times", done)
	}
	if err := repo.HandInForSilver(ctx, handIn); !errors.Is(err, quest.ErrHandInLimit) {
		t.Fatalf("a sixth time: %v", err)
	}
	if money := queryInt(t, ctx, db, "select money from player.character_wallet where character_id = $1", who); money != 500000 {
		t.Fatalf("silver %d", money)
	}
	if left := queryInt(t, ctx, db, "select stack_count from player.character_items where id = $1", handIn.ItemID); left != 3 {
		t.Fatalf("%d chests left", left)
	}
	handIn.Day = handIn.Day.AddDate(0, 0, 1)
	if err := repo.HandInForSilver(ctx, handIn); err != nil {
		t.Fatalf("the next day: %v", err)
	}
}

func TestHandIn_OneChestPaysOnceAndFailuresChangeNothing(t *testing.T) {
	ctx, db := scratchDB(t)
	repo := NewHandInRepository(db)
	who := seedRich(t, ctx, db, "zz_chest_fail", 0)
	handIn := seedChest(t, ctx, db, who, 1)
	for _, table := range []string{"player.character_items", "player.item_ledger", "player.character_daily_counts", "player.character_wallet", "player.currency_ledger"} {
		before := queryInt(t, ctx, db, ownedTotals, who)
		if err := breakTable(t, ctx, db, table, func() error { return repo.HandInForSilver(ctx, handIn) }); err == nil {
			t.Fatalf("%s: the failure was not reported", table)
		}
		if after := queryInt(t, ctx, db, ownedTotals, who); after != before {
			t.Fatalf("%s: from %d to %d", table, before, after)
		}
	}
	if done := atOnce(func() error { return repo.HandInForSilver(ctx, handIn) }); done != 1 {
		t.Fatalf("one chest paid %d times", done)
	}
	if err := repo.HandInForSilver(ctx, handIn); !errors.Is(err, grant.ErrItemChanged) {
		t.Fatalf("without a chest: %v", err)
	}
}
