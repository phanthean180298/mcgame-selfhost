// Database tests for player.execute_trade, player.save_character_currencies and WithTx.
// They need MCGAME_TEST_DB_URL (the compose database) and always roll back.
package postgres

import (
	"context"
	"errors"
	"math/rand/v2"
	"os"
	"testing"
	"time"

	"mcgame-server/internal/application/trade"
	"mcgame-server/internal/infrastructure/cache"

	"github.com/jackc/pgx/v5/pgxpool"
)

var errRollback = errors.New("roll back test data")

func inRolledBackTx(t *testing.T, fn func(ctx context.Context, db *Database)) {
	t.Helper()
	url := os.Getenv("MCGAME_TEST_DB_URL")
	if url == "" {
		t.Skip("MCGAME_TEST_DB_URL is not set")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		t.Fatal("cannot open the test database")
	}
	defer pool.Close()
	db := &Database{pool: &txPool{pool}}
	if err := db.WithTx(ctx, func(ctx context.Context) error {
		fn(ctx, db)
		return errRollback
	}); !errors.Is(err, errRollback) {
		t.Fatalf("transaction: %v", err)
	}
}

func queryInt(t *testing.T, ctx context.Context, db *Database, sql string, args ...any) int64 {
	t.Helper()
	var value int64
	if err := db.pool.QueryRow(ctx, sql, args...).Scan(&value); err != nil {
		t.Fatalf("%s: %v", sql, err)
	}
	return value
}

func seedTrader(t *testing.T, ctx context.Context, db *Database, name string, money int64) (int64, int64) {
	t.Helper()
	queryInt(t, ctx, db, `with a as (insert into public.accounts (username, password_hash) values ('zz_trader', 'x')
		on conflict (username) do nothing returning 1) select count(*) from a`)
	charID := queryInt(t, ctx, db, `insert into player.characters (account_id, name, class_id, gender)
		select id, $1, 1, 1 from public.accounts where username = 'zz_trader' returning id`, name)
	queryInt(t, ctx, db, `insert into player.character_wallet (character_id, money) values ($1, $2)
		on conflict (character_id) do update set money = excluded.money returning character_id`, charID, money)
	itemID := queryInt(t, ctx, db, `insert into player.character_items (character_id, template_id, item_type, slot_type, slot_index)
		values ($1, 1, 1, 0, 0) returning id`, charID)
	return charID, itemID
}

func TestExecuteTrade_MovesEverythingOrNothing(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		a, itemA := seedTrader(t, ctx, db, "zz_trade_a", 100)
		b, itemB := seedTrader(t, ctx, db, "zz_trade_b", 5)
		repo := NewTradeRepository(db)
		attempt := func(first trade.Side, second trade.Side, toB []cache.TradeItemMove, toA []cache.TradeItemMove) error {
			tx, _ := db.pool.current(ctx)
			nested, err := tx.Begin(ctx)
			if err != nil {
				t.Fatal(err)
			}
			err = repo.ExecuteTrade(context.WithValue(ctx, txKey{db.pool.Pool}, nested), first, second, toB, toA)
			if err != nil {
				_ = nested.Rollback(ctx)
				return err
			}
			return nested.Commit(ctx)
		}
		moveA, moveB := []cache.TradeItemMove{{ItemID: itemA, Slot: 1}}, []cache.TradeItemMove{{ItemID: itemB, Slot: 1}}
		none := []cache.TradeItemMove{}

		if attempt(trade.Side{CharacterID: a}, trade.Side{CharacterID: b, Money: 6}, moveA, none) == nil {
			t.Fatal("paid more than the wallet holds")
		}
		if attempt(trade.Side{CharacterID: a, Money: 10}, trade.Side{CharacterID: b}, moveB, none) == nil {
			t.Fatal("traded an item of the other player")
		}
		if got := queryInt(t, ctx, db, "select money from player.character_wallet where character_id = $1", a); got != 100 {
			t.Fatalf("refused trade changed money to %d", got)
		}

		if err := attempt(trade.Side{CharacterID: a, Money: 100}, trade.Side{CharacterID: b, Money: 5}, moveA, moveB); err != nil {
			t.Fatal(err)
		}
		if got := queryInt(t, ctx, db, "select money from player.character_wallet where character_id = $1", a); got != 5 {
			t.Fatalf("a has %d, want 5", got)
		}
		if got := queryInt(t, ctx, db, "select character_id from player.character_items where id = $1", itemA); got != b {
			t.Fatalf("item a belongs to %d, want %d", got, b)
		}
		if got := queryInt(t, ctx, db, "select count(*) from player.trade_logs where character1_id = $1", a); got != 1 {
			t.Fatalf("trade log rows = %d, want 1", got)
		}
	})
}

func TestExecuteTrade_SwapsThingsIntoThePlacesTheyLeave(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		a, itemA := seedTrader(t, ctx, db, "zz_trade_a", 0)
		b, itemB := seedTrader(t, ctx, db, "zz_trade_b", 0)
		toB, toA := []cache.TradeItemMove{{ItemID: itemA, Slot: 0}}, []cache.TradeItemMove{{ItemID: itemB, Slot: 0}}
		if err := NewTradeRepository(db).ExecuteTrade(ctx, trade.Side{CharacterID: a}, trade.Side{CharacterID: b}, toB, toA); err != nil {
			t.Fatal(err)
		}
		for itemID, owner := range map[int64]int64{itemA: b, itemB: a} {
			if got := queryInt(t, ctx, db, "select count(*) from player.character_items where id = $1 and character_id = $2 and slot_index = 0", itemID, owner); got != 1 {
				t.Fatalf("item %d did not reach %d in place 0", itemID, owner)
			}
		}
	})
}

func TestExecuteTrade_MovesPetsOfTheGiverOnly(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		a, _ := seedTrader(t, ctx, db, "zz_trade_a", 0)
		b, _ := seedTrader(t, ctx, db, "zz_trade_b", 0)
		petID := queryInt(t, ctx, db, "insert into player.character_pets (character_id, template_id, name) values ($1, 1, 'zz') returning id", a)
		none := []cache.TradeItemMove{}
		repo := NewTradeRepository(db)
		tx, _ := db.pool.current(ctx)
		nested, err := tx.Begin(ctx)
		if err != nil {
			t.Fatal(err)
		}
		if repo.ExecuteTrade(context.WithValue(ctx, txKey{db.pool.Pool}, nested), trade.Side{CharacterID: a}, trade.Side{CharacterID: b, PetIDs: []int64{petID}}, none, none) == nil {
			t.Fatal("gave away a pet of the other player")
		}
		_ = nested.Rollback(ctx)
		if err := repo.ExecuteTrade(ctx, trade.Side{CharacterID: a, PetIDs: []int64{petID}}, trade.Side{CharacterID: b}, none, none); err != nil {
			t.Fatal(err)
		}
		if got := queryInt(t, ctx, db, "select character_id from player.character_pets where id = $1", petID); got != b {
			t.Fatalf("pet belongs to %d, want %d", got, b)
		}
	})
}

func TestSaveCharacterCurrencies_StoresZeroAfterSpending(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		charID, _ := seedTrader(t, ctx, db, "zz_currency", 0)
		save := func(payload string) {
			t.Helper()
			if _, err := db.pool.Exec(ctx, "select player.save_character_currencies($1, $2::jsonb)", charID, payload); err != nil {
				t.Fatal(err)
			}
		}
		save(`[{"type":901,"amount":40,"always":false},{"type":902,"amount":0,"always":false}]`)
		save(`[{"type":901,"amount":0,"always":false}]`)
		if got := queryInt(t, ctx, db, "select amount from player.character_currencies where character_id = $1 and currency_type = 901", charID); got != 0 {
			t.Fatalf("spent currency is stored as %d, want 0", got)
		}
		if got := queryInt(t, ctx, db, "select count(*) from player.character_currencies where character_id = $1 and currency_type = 902", charID); got != 0 {
			t.Fatal("a currency never owned got a row")
		}
	})
}

func TestLedger_MatchesBalancesAfterManyRandomOperations(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		charID, itemID := seedTrader(t, ctx, db, "zz_ledger", 1000)
		exec := func(sql string, args ...any) {
			t.Helper()
			if _, err := db.pool.Exec(ctx, sql, args...); err != nil {
				t.Fatal(err)
			}
		}
		exec("select set_config('mcgame.reason', 'test', true)")
		random := rand.New(rand.NewPCG(1, 2))
		for i := 0; i < 1000; i++ {
			exec("update player.character_wallet set money = $2, gold = $3 where character_id = $1", charID, random.Int64N(500), random.Int64N(5))
			exec("select player.save_character_currencies($1, jsonb_build_array(jsonb_build_object('type', 901, 'amount', $2::bigint)))", charID, random.Int64N(5))
		}

		if got := queryInt(t, ctx, db, `select count(*) from (
			select currency, sum(delta) as total, (array_agg(balance order by id desc))[1] as last
			from player.currency_ledger where character_id = $1 group by currency) s where total <> last`, charID); got != 0 {
			t.Fatalf("%d currencies have a ledger sum that differs from the balance", got)
		}
		if got := queryInt(t, ctx, db, "select count(*) from player.check_currency_ledger() where character_id = $1", charID); got != 0 {
			t.Fatalf("%d balances differ from the ledger", got)
		}
		if got := queryInt(t, ctx, db, "select count(*) from player.currency_ledger where character_id = $1 and reason = 'test'", charID); got < 1000 {
			t.Fatalf("only %d ledger rows carry the reason", got)
		}

		exec("delete from player.character_items where id = $1", itemID)
		if got := queryInt(t, ctx, db, "select count(*) from player.item_ledger where item_id = $1 and (action = 'create' or snapshot is not null)", itemID); got != 2 {
			t.Fatalf("item history rows = %d, want 2", got)
		}
	})
}
