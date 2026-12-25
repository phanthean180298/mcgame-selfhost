// Database test for the vigor functions. Needs MCGAME_TEST_DB_URL and rolls back.
package postgres

import (
	"context"
	"testing"
)

func TestVigor_IsSavedAndRefilledOncePerDay(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		id, _ := seedTrader(t, ctx, db, "zz_vigor", 0)
		queryInt(t, ctx, db, "insert into player.character_resources (character_id) values ($1) on conflict (character_id) do update set vigor = 100 returning character_id", id)
		repo := NewCharacterRepository(db)
		save := func(vigor int, want int64) {
			t.Helper()
			if _, err := db.pool.Exec(ctx, "select player.save_character_vigor($1, $2)", id, vigor); err != nil {
				t.Fatal(err)
			}
			if got := queryInt(t, ctx, db, "select vigor from player.character_resources where character_id = $1", id); got != want {
				t.Fatalf("saved %d, stored %d, want %d", vigor, got, want)
			}
		}
		refill := func(day string, want bool, vigor int64) {
			t.Helper()
			got, err := repo.RefillVigor(ctx, id, day)
			if err != nil || got != want {
				t.Fatalf("refill on %s: %v %v", day, got, err)
			}
			if stored := queryInt(t, ctx, db, "select vigor from player.character_resources where character_id = $1", id); stored != vigor {
				t.Fatalf("vigor after %s: %d, want %d", day, stored, vigor)
			}
		}
		save(40, 40)
		save(-5, 0)
		save(500, 100)
		save(7, 7)
		refill("2026-12-25", true, 100)
		save(7, 7)
		refill("2026-12-25", false, 7)
		refill("2026-12-24", false, 7)
		refill("2026-12-26", true, 100)
	})
}
