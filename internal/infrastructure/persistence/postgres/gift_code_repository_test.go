// Database tests for gift codes. The race test commits, so it needs MCGAME_TEST_SCRATCH_DB_URL.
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

	"mcgame-server/internal/application/giftcode"

	"github.com/jackc/pgx/v5/pgxpool"
)

type codeLimits struct{ total, perPlayer, perCode int }

func seedCodes(t *testing.T, ctx context.Context, db *Database, key string, limits codeLimits, codes ...string) int64 {
	t.Helper()
	id := queryInt(t, ctx, db, `insert into public.giftcode_campaigns (campaign_key, name, max_total_uses, max_uses_per_player)
		values ($1, 'Thử', $2, $3) returning id`, key, limits.total, limits.perPlayer)
	queryInt(t, ctx, db, `with r as (insert into public.giftcode_rewards (campaign_id, sort_order, reward_type, amount, payload)
		values ($1, 0, 'silver', 40, '{}'), ($1, 1, 'item', 5, '{"item_id": 7}'), ($1, 2, 'item', 1, '{"item_id": 8}') returning 1)
		select count(*) from r`, id)
	for _, code := range codes {
		queryInt(t, ctx, db, "insert into public.giftcode_codes (campaign_id, code, max_uses) values ($1, $2, $3) returning id", id, code, limits.perCode)
	}
	return id
}

func seedOtherAccount(t *testing.T, ctx context.Context, db *Database, name string) int64 {
	t.Helper()
	return queryInt(t, ctx, db, `with a as (insert into public.accounts (username, password_hash) values ($1, 'x') returning id)
		insert into player.characters (account_id, name, class_id, gender) select id, $1, 1, 1 from a returning id`, name)
}

func TestGiftCode_PaysByMailOncePerAccount(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		a, _ := seedTrader(t, ctx, db, "zz_gift_a", 0)
		sibling, _ := seedTrader(t, ctx, db, "zz_gift_b", 0)
		repo := NewGiftCodeRepository(db)
		seedCodes(t, ctx, db, "zz-gift", codeLimits{0, 1, 0}, "GZZONE", "GZZTWO")
		rewards, err := repo.Rewards(ctx, "gzzone")
		if err != nil || len(rewards) != 3 || rewards[1] != (giftcode.Reward{Type: "item", Amount: 5, ItemID: 7}) {
			t.Fatalf("rewards %v, %v", rewards, err)
		}
		mails, err := repo.Redeem(ctx, a, "gzzone")
		if err != nil || len(mails) != 2 {
			t.Fatalf("mails %v, %v", mails, err)
		}
		if money := queryInt(t, ctx, db, "select sum(money)::bigint from player.mails where id = any($1)", mails); money != 40 {
			t.Fatalf("money in all mails = %d, want 40", money)
		}
		if items := queryInt(t, ctx, db, "select sum(stack_count) from player.mail_attachments where mail_id = any($1)", mails); items != 6 {
			t.Fatalf("items = %d, want 6", items)
		}
		for _, player := range []int64{a, sibling} {
			for _, code := range []string{"GZZONE", "GZZTWO"} {
				if _, err := repo.Redeem(ctx, player, code); !errors.Is(err, giftcode.ErrAlreadyUsed) {
					t.Fatalf("player %d, code %s: %v", player, code, err)
				}
			}
		}
	})
}

func TestGiftCode_RefusesClosedUsedUpAndUnknown(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		a, _ := seedTrader(t, ctx, db, "zz_gift_a", 0)
		b := seedOtherAccount(t, ctx, db, "zz_gift_other")
		repo := NewGiftCodeRepository(db)
		seedCodes(t, ctx, db, "zz-one", codeLimits{0, 1, 1}, "GZZONE")
		seedCodes(t, ctx, db, "zz-total", codeLimits{1, 1, 0}, "GZZT1", "GZZT2")
		ended := seedCodes(t, ctx, db, "zz-ended", codeLimits{0, 1, 0}, "GZZEND")
		queryInt(t, ctx, db, "update public.giftcode_campaigns set ends_at = now() - interval '1 second' where id = $1 returning id", ended)
		for _, code := range []string{"GZZONE", "GZZT1"} {
			if _, err := repo.Redeem(ctx, a, code); err != nil {
				t.Fatal(err)
			}
		}
		for code, want := range map[string]error{
			"GZZONE": giftcode.ErrUsedUp, "GZZT2": giftcode.ErrUsedUp, "GZZEND": giftcode.ErrClosed,
			"GZZNONE": giftcode.ErrUnknown, "' or 1=1 --": giftcode.ErrUnknown,
		} {
			if _, err := repo.Redeem(ctx, b, code); !errors.Is(err, want) {
				t.Errorf("%s: %v, want %v", code, err, want)
			}
		}
	})
}

func TestGiftCode_ParallelRedemptionsKeepTheLimit(t *testing.T) {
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
	const players, limit = 20, 7
	seedCodes(t, ctx, db, "race", codeLimits{limit, 1, 0}, "GRACE1", "GRACE2")
	repo := NewGiftCodeRepository(db)
	var paid, refused atomic.Int32
	var wg sync.WaitGroup
	for i := range players {
		player := seedOtherAccount(t, ctx, db, fmt.Sprintf("zz_gift_race_%d", i))
		for _, code := range []string{"GRACE1", "GRACE2", "GRACE1"} {
			wg.Go(func() {
				switch _, err := repo.Redeem(ctx, player, code); {
				case err == nil:
					paid.Add(1)
				case errors.Is(err, giftcode.ErrUsedUp), errors.Is(err, giftcode.ErrAlreadyUsed):
					refused.Add(1)
				default:
					t.Errorf("redeem: %v", err)
				}
			})
		}
	}
	wg.Wait()
	accounts := queryInt(t, ctx, db, "select count(distinct account_id) from public.giftcode_redemptions")
	if paid.Load() != limit || refused.Load() != 3*players-limit || accounts != limit {
		t.Fatalf("paid %d, refused %d, accounts %d, want %d paid", paid.Load(), refused.Load(), accounts, limit)
	}
}
