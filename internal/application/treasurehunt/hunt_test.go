// Open-sourced by BaoLT

// Rules of the Secret Realm board: dice, traps, portals, the finish, purchases and the automatic walk.
package treasurehunt

import (
	"context"
	"errors"
	"testing"
	"time"
)

type memory struct {
	version int
	state   []byte
}

func (m *memory) Get(context.Context, int64, string) (int, []byte, error) {
	return m.version, m.state, nil
}

func (m *memory) Save(_ context.Context, _ int64, _ string, version int, state []byte) (bool, error) {
	if version != m.version {
		return false, nil
	}
	m.version, m.state = version+1, state
	return true, nil
}

func board(kinds map[int]int, roll int) (*Service, *time.Time) {
	now := time.Date(2026, 12, 23, 10, 0, 0, 0, time.Local)
	service := NewService(&memory{}, func(cell int) int {
		if kind, ok := kinds[cell]; ok {
			return kind
		}
		return KindNothing
	}, func(n int) int { return min(roll, n-1) })
	service.now = func() time.Time { return now }
	return service, &now
}

func TestCellPaysOnceAndNeedsAStop(t *testing.T) {
	ctx := context.Background()
	service, _ := board(map[int]int{4: KindSmall}, 2)
	if steps, err := service.Roll(ctx, 1); err != nil || steps != 3 {
		t.Fatalf("roll: %d %v", steps, err)
	}
	if _, err := service.Roll(ctx, 1); !errors.Is(err, ErrMoving) {
		t.Fatalf("second roll while moving: %v", err)
	}
	stop, _, err := service.Arrive(ctx, 1)
	if err != nil || stop.Kind != KindSmall {
		t.Fatalf("stop: %+v %v", stop, err)
	}
	if _, _, err := service.Arrive(ctx, 1); !errors.Is(err, ErrChoice) {
		t.Fatalf("second stop: %v", err)
	}
}

func TestTrapHoldsUntilItsTime(t *testing.T) {
	ctx := context.Background()
	service, now := board(map[int]int{4: KindFirstTrap}, 2)
	_, _ = service.Roll(ctx, 1)
	_, state, _ := service.Arrive(ctx, 1)
	if state.Effect != KindFirstTrap || service.RescuePrice(state) != 25 {
		t.Fatalf("trap: %+v price %d", state, service.RescuePrice(state))
	}
	if _, err := service.Roll(ctx, 1); !errors.Is(err, ErrStuck) {
		t.Fatalf("roll in a trap: %v", err)
	}
	*now = now.Add(trapHold)
	if _, err := service.Roll(ctx, 1); err != nil {
		t.Fatalf("roll after the trap: %v", err)
	}
}

func TestSpringAndPortalMoveTheWalker(t *testing.T) {
	ctx := context.Background()
	service, _ := board(map[int]int{4: KindSpring, 2: KindPortal}, 2)
	_, _ = service.Roll(ctx, 1)
	if stop, _, _ := service.Arrive(ctx, 1); stop.Cell != firstCell {
		t.Fatalf("spring: %+v", stop)
	}
	_, _ = service.Choose(ctx, 1, 1)
	if stop, state, _ := service.Arrive(ctx, 1); stop.Cell == 2 || stop.Cell != state.Cell {
		t.Fatalf("portal: %+v", stop)
	}
}

func TestFinishStartsANewWalk(t *testing.T) {
	ctx := context.Background()
	service, now := board(nil, dieSides-1)
	for cell := firstCell; cell < LastCell; {
		if _, err := service.Roll(ctx, 1); errors.Is(err, ErrDice) {
			if _, err := service.Buy(ctx, 1, Plain, 5); err != nil {
				t.Fatal(err)
			}
			continue
		}
		*now = now.Add(time.Second)
		stop, state, err := service.Arrive(ctx, 1)
		if err != nil {
			t.Fatal(err)
		}
		if stop.Seconds > 0 {
			if stop.Kind != KindLarge || state.Cell != firstCell || len(state.Gone) != 0 {
				t.Fatalf("finish: %+v %+v", stop, state)
			}
			return
		}
		cell = state.Cell
	}
	t.Fatal("never finished")
}

func TestPurchasesHaveADailyLimit(t *testing.T) {
	ctx := context.Background()
	service, now := board(nil, 0)
	for _, count := range []int{0, -3} {
		if _, err := service.Buy(ctx, 1, Plain, count); !errors.Is(err, ErrChoice) {
			t.Fatalf("buy %d: %v", count, err)
		}
	}
	if _, err := service.Buy(ctx, 1, Lucky, DailyBuys); err != nil {
		t.Fatal(err)
	}
	if _, err := service.Buy(ctx, 1, Plain, 1); !errors.Is(err, ErrLimit) {
		t.Fatalf("over the limit: %v", err)
	}
	*now = now.AddDate(0, 0, 1)
	if _, err := service.Buy(ctx, 1, Plain, 1); err != nil {
		t.Fatalf("next day: %v", err)
	}
}

func TestAutomaticWalkWaitsAndEnds(t *testing.T) {
	ctx := context.Background()
	service, now := board(nil, 0)
	if _, err := service.StartAuto(ctx, 1, 1); err != nil {
		t.Fatal(err)
	}
	if _, _, err := service.AutoRoll(ctx, 1, false); !errors.Is(err, ErrEarly) {
		t.Fatalf("early step: %v", err)
	}
	if _, err := service.Roll(ctx, 1); !errors.Is(err, ErrAuto) {
		t.Fatalf("own roll on automatic: %v", err)
	}
	*now = now.Add(autoPause)
	if _, _, err := service.AutoRoll(ctx, 1, false); err != nil {
		t.Fatal(err)
	}
	if stop, state, _ := service.Arrive(ctx, 1); !stop.Auto || !stop.Ended || state.Auto != 0 {
		t.Fatalf("end: %+v %+v", stop, state)
	}
}
