// Open-sourced by BaoLT

// Trial rules: order of floors, tries per day, and rewards that are paid once.
package trials

import (
	"context"
	"errors"
	"testing"
	"time"
)

type memoryStates struct {
	version int
	raw     []byte
}

func (m *memoryStates) Get(context.Context, int64, string) (int, []byte, error) {
	return m.version, m.raw, nil
}

func (m *memoryStates) Save(_ context.Context, _ int64, _ string, version int, raw []byte) (bool, error) {
	if version != m.version {
		return false, nil
	}
	m.version, m.raw = version+1, raw
	return true, nil
}

func TestTrials(t *testing.T) {
	ctx := context.Background()
	now := time.Date(2026, 12, 23, 20, 0, 0, 0, time.FixedZone("ICT", 7*3600))
	service := NewService(&memoryStates{})
	service.now = func() time.Time { return now }
	want := func(step string, err, expected error) {
		t.Helper()
		if !errors.Is(err, expected) {
			t.Fatalf("%s: got %v, want %v", step, err, expected)
		}
	}
	if week(now) != "11|21|1" {
		t.Fatalf("week = %s", week(now))
	}
	_, _, err := service.Start(ctx, 1, 129, 1)
	want("low level", err, ErrLevelTooLow)
	_, _, err = service.Start(ctx, 1, 160, 2)
	want("closed floor", err, ErrFloorClosed)
	_, _, err = service.TakeFirst(ctx, 1, 1)
	want("reward before passing", err, ErrNoReward)
	_, _, err = service.TakeWeekly(ctx, 1)
	want("weekly before passing", err, ErrNoReward)
	for i := 0; i < TriesPerDay; i++ {
		_, _, err = service.Start(ctx, 1, 160, 1)
		want("start", err, nil)
	}
	_, _, err = service.Start(ctx, 1, 160, 1)
	want("sixth try", err, ErrNoTriesLeft)
	_, err = service.Passed(ctx, 1, 1, 80)
	want("pass", err, nil)
	first, _, err := service.TakeFirst(ctx, 1, 1)
	want("first reward", err, nil)
	if len(first) != 4 {
		t.Fatalf("first reward = %v", first)
	}
	_, _, err = service.TakeFirst(ctx, 1, 1)
	want("first reward again", err, ErrNoReward)
	_, _, err = service.TakeWeekly(ctx, 1)
	want("weekly", err, nil)
	_, _, err = service.TakeWeekly(ctx, 1)
	want("weekly again", err, ErrNoReward)
	now = now.AddDate(0, 0, 7)
	_, _, err = service.TakeWeekly(ctx, 1)
	want("next week without passing", err, ErrNoReward)
	_, _, err = service.Start(ctx, 1, 160, 2)
	want("second floor stays open", err, nil)
}
