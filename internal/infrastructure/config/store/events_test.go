package store

import (
	"context"
	"os"
	"testing"
	"time"

	"mcgame-server/internal/domain/eventplan"

	"github.com/jackc/pgx/v5/pgxpool"
	"go.uber.org/zap"
)

func TestTimedMultiplier_ReplacesTheStandingOneOnlyWhileItRuns(t *testing.T) {
	start := time.Date(2026, 12, 26, 19, 0, 0, 0, time.UTC)
	snap := snapshot{ExpMultiplier: 1.5, DropMultiplier: 1, GoldMultiplier: 1,
		TimedMultipliers: []TimedMultiplier{{Exp: 2, Drop: 3, Gold: 1, StartsAt: start, EndsAt: start.Add(time.Hour)}}}
	for _, tc := range []struct {
		name      string
		when      time.Time
		exp, drop float64
	}{
		{"before", start.Add(-time.Second), 1.5, 1},
		{"first second", start, 2, 3},
		{"last second", start.Add(time.Hour - time.Second), 2, 3},
		{"after", start.Add(time.Hour), 1.5, 1},
	} {
		if got := snap.multipliersAt(tc.when); got.Exp != tc.exp || got.Drop != tc.drop {
			t.Errorf("%s: %+v", tc.name, got)
		}
	}
}

func TestStore_ReadsTheEventsOfTheDatabase(t *testing.T) {
	url := os.Getenv("MCGAME_TEST_DB_URL")
	if url == "" {
		t.Skip("MCGAME_TEST_DB_URL is not set")
	}
	t.Cleanup(eventplan.Reset)
	pool, err := pgxpool.New(t.Context(), url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	if _, err := New(context.Background(), pool, zap.NewNop()); err != nil {
		t.Fatal(err)
	}
	rows, err := pool.Query(t.Context(), "select code, length_minutes, stopped_at is not null from public.list_event_schedule() where is_built")
	if err != nil {
		t.Fatal(err)
	}
	defer rows.Close()
	count := 0
	for rows.Next() {
		var (
			code    string
			length  int
			stopped bool
		)
		if err := rows.Scan(&code, &length, &stopped); err != nil {
			t.Fatal(err)
		}
		if plan := eventplan.Of(code); plan.Length != length || plan.Stopped() != stopped {
			t.Errorf("%s: %+v", code, plan)
		}
		count++
	}
	if count != len(eventplan.Defaults()) {
		t.Errorf("%d events in the database", count)
	}
}
