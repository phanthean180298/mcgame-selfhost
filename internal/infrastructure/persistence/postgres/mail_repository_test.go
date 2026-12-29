// Database tests for mail. The race test commits, so it runs only on a throwaway copy of the schema
// named by MCGAME_TEST_SCRATCH_DB_URL; the others roll back.
package postgres

import (
	"context"
	"errors"
	"os"
	"slices"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"mcgame-server/internal/application/mail"
	"mcgame-server/internal/domain/item"

	"github.com/jackc/pgx/v5/pgxpool"
)

func seedCampaign(t *testing.T, ctx context.Context, repo *MailRepository, reference string, to []int64) int64 {
	t.Helper()
	id, created, err := repo.CreateCampaign(ctx, mail.Campaign{
		Reference: reference, Subject: "Quà", Text: "Tặng bạn", Money: 40, Gold: 2,
		TemplateID: 7, ItemType: item.ItemTypeConsumable, StackCount: 5, RecipientIDs: to, CreatedBy: "test",
	})
	if err != nil || !created {
		t.Fatalf("create campaign: %v %v", created, err)
	}
	return id
}

func giftStacks(counts ...int) []*item.Item {
	stacks := make([]*item.Item, 0, len(counts))
	for i, count := range counts {
		it := item.NewItem(0, 7, item.ItemTypeConsumable, item.SlotTypeBag, 10+i)
		it.StackCount = count
		stacks = append(stacks, it)
	}
	return stacks
}

func TestMail_CampaignReachesEachPlayerOnce(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		a, _ := seedTrader(t, ctx, db, "zz_mail_a", 100)
		b, _ := seedTrader(t, ctx, db, "zz_mail_b", 100)
		repo := NewMailRepository(db)
		id := seedCampaign(t, ctx, repo, "zz-ref", []int64{a, b})
		if again, created, err := repo.CreateCampaign(ctx, mail.Campaign{Reference: "zz-ref", Subject: "x", CreatedBy: "test"}); err != nil || created || again != id {
			t.Fatalf("same reference: %d %v %v", again, created, err)
		}
		var reached []int64
		for finished := false; !finished; {
			var batch []mail.Delivery
			var err error
			if batch, finished, err = repo.DeliverCampaign(ctx, id, 1); err != nil {
				t.Fatal(err)
			}
			for _, delivery := range batch {
				reached = append(reached, delivery.RecipientID)
			}
		}
		if !slices.Equal(reached, []int64{a, b}) {
			t.Fatalf("reached %v, want %v", reached, []int64{a, b})
		}
		if batch, finished, err := repo.DeliverCampaign(ctx, id, 10); err != nil || !finished || len(batch) != 0 {
			t.Fatalf("second run: %v %v %v", batch, finished, err)
		}
	})
}

func TestMail_ClaimPaysItemsAndCurrency(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		a, _ := seedTrader(t, ctx, db, "zz_mail_a", 100)
		other, _ := seedTrader(t, ctx, db, "zz_mail_b", 100)
		repo := NewMailRepository(db)
		delivered, _, err := repo.DeliverCampaign(ctx, seedCampaign(t, ctx, repo, "zz-ref", []int64{a}), 10)
		if err != nil || len(delivered) != 1 {
			t.Fatalf("deliver: %v %v", delivered, err)
		}
		mailID := delivered[0].MailID
		if _, err := repo.Claim(ctx, &mail.Mail{ID: mailID, RecipientID: other}, giftStacks(5)); !errors.Is(err, mail.ErrGone) {
			t.Fatalf("claim by another player: %v", err)
		}
		stacks := giftStacks(3, 2)
		if _, err := repo.Claim(ctx, &mail.Mail{ID: mailID, RecipientID: a}, stacks); err != nil {
			t.Fatal(err)
		}
		if _, err := repo.Claim(ctx, &mail.Mail{ID: mailID, RecipientID: a}, giftStacks(5)); !errors.Is(err, mail.ErrClaimed) {
			t.Fatalf("second claim: %v", err)
		}
		if money := queryInt(t, ctx, db, "select money from player.character_wallet where character_id = $1", a); money != 140 {
			t.Fatalf("money = %d, want 140", money)
		}
		if count := queryInt(t, ctx, db, "select stack_count from player.character_items where id = $1 and slot_index = 11", stacks[1].ID); count != 2 {
			t.Fatalf("second stack = %d", count)
		}
		if rows := queryInt(t, ctx, db, "select count(*) from player.item_ledger where to_character_id = $1 and reason = 'mail:' || $2::bigint", a, mailID); rows != 2 {
			t.Fatalf("item ledger rows = %d, want 2", rows)
		}
		listed, err := repo.List(ctx, a, 0, 10)
		if err != nil || len(listed) != 1 || !listed[0].Claimed || listed[0].SenderID != 0 {
			t.Fatalf("listed %+v, %v", listed, err)
		}
	})
}

func TestMail_ClaimRefusesOtherItems(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		a, _ := seedTrader(t, ctx, db, "zz_mail_a", 100)
		repo := NewMailRepository(db)
		delivered, _, err := repo.DeliverCampaign(ctx, seedCampaign(t, ctx, repo, "zz-ref", []int64{a}), 10)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := repo.Claim(ctx, &mail.Mail{ID: delivered[0].MailID, RecipientID: a}, giftStacks(5, 1)); err == nil {
			t.Fatal("more items than the mail holds were accepted")
		}
	})
}

func TestMail_BetweenPlayers(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		a, _ := seedTrader(t, ctx, db, "zz_mail_a", 0)
		b, _ := seedTrader(t, ctx, db, "zz_mail_b", 0)
		repo := NewMailRepository(db)
		hostile := `'); drop table player.mails; --`
		sent, err := repo.SendPlayer(ctx, a, "ZZ_MAIL_B", hostile, hostile)
		if err != nil || sent.RecipientID != b || sent.RecipientName != "zz_mail_b" {
			t.Fatalf("sent %+v, %v", sent, err)
		}
		if _, err := repo.SendPlayer(ctx, a, hostile, "x", "x"); !errors.Is(err, mail.ErrNoRecipient) {
			t.Fatalf("hostile name: %v", err)
		}
		if _, err := repo.SendPlayer(ctx, a, "zz_mail_a", "x", "x"); !errors.Is(err, mail.ErrSelf) {
			t.Fatalf("to self: %v", err)
		}
		listed, err := repo.List(ctx, b, sent.MailID, 1)
		if err != nil || len(listed) != 1 || listed[0].Text != hostile {
			t.Fatalf("listed %+v, %v", listed, err)
		}
		if _, err := repo.MarkRead(ctx, sent.MailID, a); !errors.Is(err, mail.ErrGone) {
			t.Fatalf("read by the sender: %v", err)
		}
		if _, err := repo.MarkRead(ctx, sent.MailID, b); err != nil {
			t.Fatal(err)
		}
		if days := queryInt(t, ctx, db, "select extract(day from expires_at - now())::bigint from player.mails where id = $1", sent.MailID); days != 10 {
			t.Fatalf("a read mail lasts %d days, want 10", days)
		}
		if deleted, _, err := repo.Delete(ctx, []int64{sent.MailID}, a); err != nil || len(deleted) != 0 {
			t.Fatalf("deleted by the sender: %v %v", deleted, err)
		}
		for range mail.DailySendLimit - 1 {
			if _, err := repo.SendPlayer(ctx, a, "zz_mail_b", "x", "x"); err != nil {
				t.Fatal(err)
			}
		}
		if _, err := repo.SendPlayer(ctx, a, "zz_mail_b", "x", "x"); !errors.Is(err, mail.ErrDailyLimit) {
			t.Fatalf("over the daily limit: %v", err)
		}
		queryInt(t, ctx, db, "with s as (insert into player.blocks (character_id, blocked_id) values ($1, $2) returning 1) select count(*) from s", a, b)
		if _, err := repo.SendPlayer(ctx, b, "zz_mail_a", "x", "x"); !errors.Is(err, mail.ErrBlocked) {
			t.Fatalf("blocked sender: %v", err)
		}
	})
}

func TestMail_FiftyClaimsAtOncePayOnce(t *testing.T) {
	url := os.Getenv("MCGAME_TEST_SCRATCH_DB_URL")
	if url == "" {
		t.Skip("MCGAME_TEST_SCRATCH_DB_URL is not set")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		t.Fatal("cannot open the scratch database")
	}
	defer pool.Close()
	db := &Database{pool: &txPool{pool}}
	queryInt(t, ctx, db, `with a as (insert into public.accounts (username, password_hash) values ('zz_race', 'x') returning 1) select count(*) from a`)
	player, _ := seedTrader(t, ctx, db, "zz_race", 100)
	repo := NewMailRepository(db)
	campaign := seedCampaign(t, ctx, repo, "race", []int64{player})
	var wg sync.WaitGroup
	for range 10 {
		wg.Go(func() { _, _, _ = repo.DeliverCampaign(ctx, campaign, 10) })
	}
	wg.Wait()
	if mails := queryInt(t, ctx, db, "select count(*) from player.mails where recipient_id = $1", player); mails != 1 {
		t.Fatalf("mails = %d, want 1", mails)
	}
	mailID := queryInt(t, ctx, db, "select id from player.mails where recipient_id = $1", player)

	var claimed, already atomic.Int32
	for i := range 50 {
		wg.Go(func() {
			stacks := giftStacks(5)
			stacks[0].SlotIndex = 20 + i
			switch _, err := repo.Claim(ctx, &mail.Mail{ID: mailID, RecipientID: player}, stacks); {
			case err == nil:
				claimed.Add(1)
			case errors.Is(err, mail.ErrClaimed):
				already.Add(1)
			}
		})
	}
	wg.Wait()
	money := queryInt(t, ctx, db, "select money from player.character_wallet where character_id = $1", player)
	items := queryInt(t, ctx, db, "select count(*) from player.character_items where character_id = $1 and template_id = 7", player)
	if claimed.Load() != 1 || already.Load() != 49 || money != 140 || items != 1 {
		t.Fatalf("claimed %d, already %d, money %d, items %d", claimed.Load(), already.Load(), money, items)
	}
}
