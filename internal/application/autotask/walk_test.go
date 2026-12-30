// Checks that a walk by hand takes one entry thing, shares the three runs of the day with the sweep,
// pays each boss once and closes after its time.
package autotask

import (
	"context"
	"errors"
	"testing"
	"time"
)

const day = 24 * time.Hour

func TestWalkAndSweepShareTheThreeRuns(t *testing.T) {
	s, m, now := setup(120, 9)
	ctx := context.Background()
	entry := dungeons[2].entry
	for range 2 {
		used, err := s.OpenWalk(ctx, 1, 2)
		if err != nil || len(used) != 1 || used[0].TemplateID != entry {
			t.Fatalf("walk took %v, %v", used, err)
		}
	}
	if _, err := s.Start(ctx, 1, 2); err != nil {
		t.Fatalf("sweep after two walks: %v", err)
	}
	m.things[entry] = 1
	if _, err := s.OpenWalk(ctx, 1, 2); !errors.Is(err, ErrDaily) || m.things[entry] != 1 {
		t.Fatalf("fourth run = %v, things left %d", err, m.things[entry])
	}
	*now = now.Add(day)
	if _, err := s.OpenWalk(ctx, 1, 2); err != nil {
		t.Fatalf("the next day: %v", err)
	}
	if err := s.CheckWalk(ctx, 1, 2); !errors.Is(err, ErrNoEntry) {
		t.Fatalf("without the thing = %v", err)
	}
}

func TestWalkSurvivesMidnightAndPaysEachBossOnce(t *testing.T) {
	s, _, now := setup(120, 0)
	ctx := context.Background()
	if _, err := s.WinWalkFight(ctx, 1, 2, 684, day); !errors.Is(err, ErrNoWalk) {
		t.Fatalf("fight without a walk = %v", err)
	}
	if _, err := s.OpenWalk(ctx, 1, 2); err != nil {
		t.Fatal(err)
	}
	started := *now
	*now = now.Add(20 * time.Hour)
	starts, err := s.Walks(ctx, 1, day)
	if err != nil || !starts[2].Equal(started) {
		t.Fatalf("walk after midnight = %v, %v", starts, err)
	}
	for _, want := range []float64{2.8, 0} {
		if share, err := s.WinWalkFight(ctx, 1, 2, 684, day); err != nil || share != want {
			t.Fatalf("share = %v, %v, want %v", share, err, want)
		}
	}
	if share, _ := s.WinWalkFight(ctx, 1, 2, 685, day); share != 2.8 {
		t.Fatalf("second boss pays %v", share)
	}
	*now = now.Add(5 * time.Hour)
	if starts, _ := s.Walks(ctx, 1, day); len(starts) != 0 {
		t.Fatalf("an old walk is still open: %v", starts)
	}
}

func TestWalkPaysNoMoreFightsThanTheSweepAndGivesAThingOnce(t *testing.T) {
	s, _, _ := setup(120, 9)
	ctx := context.Background()
	if _, err := s.OpenWalk(ctx, 1, 2); err != nil {
		t.Fatal(err)
	}
	if first, err := s.TakeWalkThing(ctx, 1, 2, 5, day); err != nil || !first {
		t.Fatalf("first = %v, %v", first, err)
	}
	paid := 0
	for boss := range dungeons[2].battles + 3 {
		if share, err := s.WinWalkFight(ctx, 1, 2, 9000+boss, day); err != nil {
			t.Fatal(err)
		} else if share > 0 {
			paid++
		}
	}
	if paid != dungeons[2].battles {
		t.Errorf("%d fights paid, want %d", paid, dungeons[2].battles)
	}
	if again, err := s.TakeWalkThing(ctx, 1, 2, 5, day); err != nil || again {
		t.Errorf("the same thing again = %v, %v", again, err)
	}
}
