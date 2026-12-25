// Database tests for donate. Those that commit or add triggers need MCGAME_TEST_SCRATCH_DB_URL.
package postgres

import (
	"context"
	"errors"
	"fmt"
	"os"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"mcgame-server/internal/application/donate"
	"mcgame-server/internal/domain/item"

	"github.com/jackc/pgx/v5/pgxpool"
)

const donateTotals = `select coalesce(sum(donate * 1000003 + coin * 10007 + coin_exchanged * 101 + donate_owed * 13 + coin_owed), 0)::bigint
	+ (select coalesce(sum(gold), 0) from player.character_wallet)::bigint + (select count(*) from player.character_items)
	+ (select count(*) from player.mails) + (select count(*) from public.donate_ledger) from public.donate_accounts`

type donateSeed struct {
	db        *Database
	repo      *DonateRepository
	character int64
	account   string
	good      int64
	milestone int64
}

func seedDonate(t *testing.T, ctx context.Context, db *Database, name string) donateSeed {
	t.Helper()
	queryInt(t, ctx, db, `with s as (insert into public.gm_settings (key, value) values ('donate_enabled', 'true')
		on conflict (key) do update set value = 'true' returning 1) select count(*) from s`)
	s := donateSeed{db: db, repo: NewDonateRepository(db), character: seedOtherAccount(t, ctx, db, name)}
	queryInt(t, ctx, db, "insert into player.character_wallet (character_id) values ($1) on conflict (character_id) do update set gold = 0 returning character_id", s.character)
	if err := db.pool.QueryRow(ctx, "select account_id::text from player.characters where id = $1", s.character).Scan(&s.account); err != nil {
		t.Fatal(err)
	}
	s.good = queryInt(t, ctx, db, "insert into public.donate_goods (template_id, item_type, stack_count, price, account_limit, is_enabled) values (7, 1, 2, 30, 5, true) returning id")
	s.milestone = queryInt(t, ctx, db, `insert into public.coin_milestones (coin_needed, name, gold, items, is_enabled)
		values ((select max(n) from generate_series(1, 450) as n where not exists (select 1 from public.coin_milestones where coin_needed = n)), 'Mốc thử', 5, '[{"id":7,"type":1,"count":3,"bound":true},{"id":8,"type":1,"count":1,"bound":true}]', true) returning id`)
	return s
}

func (s donateSeed) add(t *testing.T, ctx context.Context, vnd int64, code string) string {
	t.Helper()
	var status string
	if err := s.db.pool.QueryRow(ctx, "select status from public.add_donate($1, $2, 'test', $3, '', 'test')", s.account, vnd, code).Scan(&status); err != nil {
		t.Fatal(err)
	}
	return status
}

func (s donateSeed) balance(t *testing.T, ctx context.Context, column string) int64 {
	t.Helper()
	return queryInt(t, ctx, s.db, "select "+column+" from public.donate_accounts where account_id = $1::uuid", s.account)
}

func (s donateSeed) checkBooks(t *testing.T, ctx context.Context) {
	t.Helper()
	if wrong := queryInt(t, ctx, s.db, "select count(*) from public.donate_mismatches()"); wrong != 0 {
		t.Fatalf("%d balances do not match the ledger or the records", wrong)
	}
}

func goodsOf(count int) []*item.Item {
	it := item.NewItem(0, 7, item.ItemTypeConsumable, item.SlotTypeBag, 1)
	it.StackCount, it.IsBound = count, true
	return []*item.Item{it}
}

func TestDonate_TheWholeWay(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		s := seedDonate(t, ctx, db, "zz_donate")
		if got := s.add(t, ctx, 1_000_000, "ZZ-ONE"); got != "added" {
			t.Fatal(got)
		}
		if got := s.add(t, ctx, 1_000_000, " zz-one "); got != "duplicate" {
			t.Fatalf("same code again: %s", got)
		}
		if s.balance(t, ctx, "donate") != 1000 || s.balance(t, ctx, "coin") != 10000 {
			t.Fatal("1,000,000 VND must give 1,000 donate and 10,000 coin")
		}
		if _, err := s.repo.ClaimMilestone(ctx, s.character, s.milestone); !errors.Is(err, donate.ErrNotReached) {
			t.Fatalf("milestone before any exchange: %v", err)
		}
		if err := s.repo.Exchange(ctx, s.character, 10001, 100010, "request-0"); !errors.Is(err, donate.ErrNotEnough) {
			t.Fatalf("too much coin: %v", err)
		}
		if err := s.repo.Exchange(ctx, s.character, 10000, 100000, "request-1"); err != nil {
			t.Fatal(err)
		}
		if gold := queryInt(t, ctx, db, "select gold from player.character_wallet where character_id = $1", s.character); gold != 100000 {
			t.Fatalf("gold = %d", gold)
		}
		mails, err := s.repo.ClaimMilestone(ctx, s.character, s.milestone)
		if err != nil || len(mails) != 2 {
			t.Fatalf("milestone mails %v, %v", mails, err)
		}
		if _, err := s.repo.ClaimMilestone(ctx, s.character, s.milestone); !errors.Is(err, donate.ErrClaimed) {
			t.Fatalf("second claim: %v", err)
		}
		purchase := donate.Purchase{CharacterID: s.character, GoodID: s.good, Quantity: 2, Price: 30, Request: "purchase-1"}
		if err := s.repo.Buy(ctx, purchase, goodsOf(5)); !errors.Is(err, donate.ErrChanged) {
			t.Fatalf("wrong item count: %v", err)
		}
		if err := s.repo.Buy(ctx, purchase, goodsOf(4)); err != nil {
			t.Fatal(err)
		}
		purchase.Request, purchase.Quantity = "purchase-2", 4
		if err := s.repo.Buy(ctx, purchase, goodsOf(8)); !errors.Is(err, donate.ErrLimit) {
			t.Fatalf("over the limit: %v", err)
		}
		purchase.Quantity, purchase.Price = 1, 1
		if err := s.repo.Buy(ctx, purchase, goodsOf(2)); !errors.Is(err, donate.ErrChanged) {
			t.Fatalf("old price: %v", err)
		}
		state, err := s.repo.State(ctx, s.character)
		if err != nil || state.Donate != 940 || state.Coin != 0 || state.Exchanged != 10000 || state.GoldPerCoin != 10 {
			t.Fatalf("state %+v, %v", state, err)
		}
		entries, err := s.repo.History(ctx, s.character, 10)
		if err != nil || len(entries) != 4 || entries[0].Reason != "purchase" || entries[0].Amount != -60 {
			t.Fatalf("history %+v, %v", entries, err)
		}
		s.checkBooks(t, ctx)
	})
}

func TestDonate_ReversingWhatWasSpentLeavesADebtThatTheNextOrderPays(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		s := seedDonate(t, ctx, db, "zz_reverse")
		s.add(t, ctx, 100_000, "ZZ-REV-1")
		if err := s.repo.Exchange(ctx, s.character, 700, 7000, "request-r"); err != nil {
			t.Fatal(err)
		}
		reverse := func() (status string) {
			if err := db.pool.QueryRow(ctx, `select status from public.reverse_donate(
				(select id from public.donate_orders where transaction_code = 'ZZ-REV-1'), 'nhập sai', 'test')`).Scan(&status); err != nil {
				t.Fatal(err)
			}
			return status
		}
		if got := reverse(); got != "reversed" {
			t.Fatal(got)
		}
		if got := reverse(); got != "already" {
			t.Fatalf("second reversal: %s", got)
		}
		if s.balance(t, ctx, "donate") != 0 || s.balance(t, ctx, "coin") != 0 || s.balance(t, ctx, "coin_owed") != 700 {
			t.Fatal("700 spent coin must be owed")
		}
		s.checkBooks(t, ctx)
		s.add(t, ctx, 100_000, "ZZ-REV-2")
		if s.balance(t, ctx, "coin") != 300 || s.balance(t, ctx, "coin_owed") != 0 || s.balance(t, ctx, "donate") != 100 {
			t.Fatal("the next order must pay the debt first")
		}
		s.checkBooks(t, ctx)
	})
}

func TestDonate_SwitchedOffMovesNothing(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		s := seedDonate(t, ctx, db, "zz_off")
		s.add(t, ctx, 100_000, "ZZ-OFF-1")
		queryInt(t, ctx, db, "update public.gm_settings set value = 'false' where key = 'donate_enabled' returning 1")
		if got := s.add(t, ctx, 100_000, "ZZ-OFF-2"); got != "off" {
			t.Fatal(got)
		}
		purchase := donate.Purchase{CharacterID: s.character, GoodID: s.good, Quantity: 1, Price: 30, Request: "purchase-off"}
		_, claimErr := s.repo.ClaimMilestone(ctx, s.character, s.milestone)
		for name, err := range map[string]error{
			"exchange": s.repo.Exchange(ctx, s.character, 1, 10, "request-off"),
			"buy":      s.repo.Buy(ctx, purchase, goodsOf(2)),
			"claim":    claimErr,
		} {
			if !errors.Is(err, donate.ErrOff) {
				t.Errorf("%s: %v", name, err)
			}
		}
	})
}

func scratchDB(t *testing.T) (context.Context, *Database) {
	t.Helper()
	url := os.Getenv("MCGAME_TEST_SCRATCH_DB_URL")
	if url == "" {
		t.Skip("MCGAME_TEST_SCRATCH_DB_URL is not set")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
	t.Cleanup(cancel)
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		t.Fatal("cannot open the scratch database")
	}
	t.Cleanup(pool.Close)
	return ctx, &Database{pool: &txPool{pool}}
}

func TestDonate_FiftyEqualCallsCountOnce(t *testing.T) {
	ctx, db := scratchDB(t)
	tag := time.Now().UnixNano()
	s := seedDonate(t, ctx, db, fmt.Sprintf("zz_race_%d", tag))
	purchase := donate.Purchase{CharacterID: s.character, GoodID: s.good, Quantity: 1, Price: 30, Request: "race-purchase"}
	steps := []struct {
		name string
		call func() bool
	}{
		{"order", func() bool { return s.add(t, ctx, 100_000, fmt.Sprintf("RACE-%d", tag)) == "added" }},
		{"exchange", func() bool { return s.repo.Exchange(ctx, s.character, 450, 4500, "race-exchange") == nil }},
		{"buy", func() bool { return s.repo.Buy(ctx, purchase, goodsOf(2)) == nil }},
		{"milestone", func() bool { _, err := s.repo.ClaimMilestone(ctx, s.character, s.milestone); return err == nil }},
	}
	for _, step := range steps {
		var done atomic.Int32
		var wg sync.WaitGroup
		for range 50 {
			wg.Go(func() {
				if step.call() {
					done.Add(1)
				}
			})
		}
		wg.Wait()
		if done.Load() != 1 {
			t.Fatalf("%s counted %d times", step.name, done.Load())
		}
	}
	if s.balance(t, ctx, "donate") != 70 || s.balance(t, ctx, "coin") != 550 {
		t.Fatalf("donate %d, coin %d", s.balance(t, ctx, "donate"), s.balance(t, ctx, "coin"))
	}
	s.checkBooks(t, ctx)
}

func TestDonate_DifferentCallsAtOnceNeverOverspend(t *testing.T) {
	ctx, db := scratchDB(t)
	tag := time.Now().UnixNano()
	s := seedDonate(t, ctx, db, fmt.Sprintf("zz_spend_%d", tag))
	s.add(t, ctx, 100_000, fmt.Sprintf("SPEND-%d", tag))
	var done atomic.Int32
	var wg sync.WaitGroup
	for i := range 50 {
		wg.Go(func() {
			if s.repo.Exchange(ctx, s.character, 90, 900, fmt.Sprintf("spend-request-%d", i)) == nil {
				done.Add(1)
			}
		})
	}
	wg.Wait()
	if done.Load() != 11 || s.balance(t, ctx, "coin") != 10 {
		t.Fatalf("%d exchanges, %d coin left; want 11 and 10", done.Load(), s.balance(t, ctx, "coin"))
	}
	s.checkBooks(t, ctx)
}

func TestDonate_AFailureAtAnyStepChangesNothing(t *testing.T) {
	ctx, db := scratchDB(t)
	tag := time.Now().UnixNano()
	s := seedDonate(t, ctx, db, fmt.Sprintf("zz_fail_%d", tag))
	s.add(t, ctx, 1_000_000, fmt.Sprintf("FAIL-%d", tag))
	if err := s.repo.Exchange(ctx, s.character, 450, 4500, "before-failures"); err != nil {
		t.Fatal(err)
	}
	exec := func(sql string) {
		t.Helper()
		if _, err := db.pool.Exec(ctx, sql); err != nil {
			t.Fatal(err)
		}
	}
	exec(`create or replace function public.zz_break() returns trigger language plpgsql as $$ begin raise exception 'broken on purpose'; end $$`)
	exchange := func() error { return s.repo.Exchange(ctx, s.character, 10, 100, "failing-exchange") }
	buy := func() error {
		return s.repo.Buy(ctx, donate.Purchase{CharacterID: s.character, GoodID: s.good, Quantity: 1, Price: 30, Request: "failing-buy"}, goodsOf(2))
	}
	claim := func() error { _, err := s.repo.ClaimMilestone(ctx, s.character, s.milestone); return err }
	add := func() error {
		_, err := db.pool.Exec(ctx, "select * from public.add_donate($1, 1000, 'test', $2, '', 'test')", s.account, fmt.Sprintf("BROKEN-%d", tag))
		return err
	}
	for _, step := range []struct {
		table string
		call  func() error
	}{
		{"public.donate_accounts", add}, {"public.donate_ledger", add},
		{"public.coin_exchanges", exchange}, {"public.donate_ledger", exchange}, {"player.character_wallet", exchange},
		{"public.donate_purchases", buy}, {"public.donate_ledger", buy}, {"player.character_items", buy},
		{"player.mails", claim}, {"player.mail_attachments", claim}, {"public.coin_milestone_claims", claim},
	} {
		before := queryInt(t, ctx, db, donateTotals)
		exec("create trigger zz_break after insert or update on " + step.table + " for each row execute function public.zz_break()")
		err := step.call()
		exec("drop trigger zz_break on " + step.table)
		if err == nil {
			t.Fatalf("%s: the failure was not reported", step.table)
		}
		if after := queryInt(t, ctx, db, donateTotals); after != before {
			t.Fatalf("%s: totals changed from %d to %d", step.table, before, after)
		}
	}
	s.checkBooks(t, ctx)
	for _, call := range []func() error{add, exchange, buy, claim} {
		if err := call(); err != nil {
			t.Fatalf("after the failures: %v", err)
		}
	}
}

func TestDonate_LedgerCannotBeChanged(t *testing.T) {
	ctx, db := scratchDB(t)
	tag := time.Now().UnixNano()
	s := seedDonate(t, ctx, db, fmt.Sprintf("zz_ledger_%d", tag))
	s.add(t, ctx, 1000, fmt.Sprintf("LEDGER-%d", tag))
	for _, sql := range []string{"update public.donate_ledger set amount = 5", "delete from public.donate_ledger", "truncate public.donate_ledger"} {
		if _, err := db.pool.Exec(ctx, sql); err == nil {
			t.Errorf("%s was accepted", sql)
		}
	}
}
