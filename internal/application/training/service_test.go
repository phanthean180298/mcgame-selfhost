// Open-sourced by BaoLT

// Goals pay once, the paid row stays closed until it is bought, and awards stop at the free bag slots.
package training

import (
	"context"
	"errors"
	"testing"
	"time"

	appactivity "mcgame-server/internal/application/activity"
)

type memory struct {
	version int
	state   []byte
}

func (m *memory) Get(context.Context, int64, string) (int, []byte, error) {
	return m.version, m.state, nil
}

func (m *memory) Save(_ context.Context, _ int64, _ string, _ int, state []byte) (bool, error) {
	m.version, m.state = m.version+1, state
	return true, nil
}

type book map[string]int

func (b book) Today(context.Context, int64) (map[string]int, error) { return b, nil }

func (b book) Week(context.Context, int64) (appactivity.DiaryWeek, error) {
	return appactivity.DiaryWeek{Points: 999, Counts: b}, nil
}

func wants(t *testing.T, step string, got, want error) {
	t.Helper()
	if !errors.Is(got, want) {
		t.Fatalf("%s: got %v, want %v", step, got, want)
	}
}

func TestCourse(t *testing.T) {
	ctx := context.Background()
	service := NewService(&memory{}, book{"1": 3, "2": 2, "19": 30})
	now := time.Date(2026, 12, 23, 9, 0, 0, 0, time.Local)
	service.now = func() time.Time { return now }

	wants(t, "goals closed", service.TakeDaily(ctx, 1, 1), ErrClosed)
	wants(t, "open", service.Open(ctx, 1), nil)
	wants(t, "daily", service.TakeDaily(ctx, 1, 1), nil)
	wants(t, "daily twice", service.TakeDaily(ctx, 1, 1), ErrGoal)
	wants(t, "daily unfinished", service.TakeDaily(ctx, 1, 2), ErrGoal)
	wants(t, "daily unknown", service.TakeDaily(ctx, 1, 99), ErrGoal)
	wants(t, "weekly", service.TakeWeekly(ctx, 1, 2), nil)
	wants(t, "weekly points short", service.TakeWeekly(ctx, 1, pointsGoal), ErrGoal)
	wants(t, "levels before the paid course", service.BuyLevels(ctx, 1, 1), ErrLocked)
	_, err := service.TakeAwards(ctx, 1, false, 5)
	wants(t, "no level yet", err, ErrNothing)

	wants(t, "upgrade", service.Upgrade(ctx, 1), nil)
	wants(t, "upgrade twice", service.Upgrade(ctx, 1), ErrOwned)
	wants(t, "too many levels", service.BuyLevels(ctx, 1, Levels+1), ErrTop)
	wants(t, "negative levels", service.BuyLevels(ctx, 1, -1), ErrTop)
	wants(t, "buy levels", service.BuyLevels(ctx, 1, 6), nil)
	_, err = service.TakeAwards(ctx, 1, false, 0)
	wants(t, "bag full", err, ErrBagFull)
	awards, err := service.TakeAwards(ctx, 1, false, 3)
	wants(t, "awards", err, nil)
	if len(awards) != 3 || awards[2] != (Award{Item: 6733, Count: 10}) {
		t.Fatalf("awards: %v", awards)
	}
	view, err := service.View(ctx, 1)
	wants(t, "view", err, nil)
	if view.State.Free != 3 || view.State.Level() != 6 || view.Days != 9 || view.Daily["1"] != goalTaken || view.Daily["2"] != "2/3" {
		t.Fatalf("view: %+v", view)
	}

	now = now.AddDate(0, 1, 0)
	view, err = service.View(ctx, 1)
	wants(t, "next course", err, nil)
	if view.State.Advanced || view.State.Exp != 0 || view.State.Opened {
		t.Fatalf("next course: %+v", view.State)
	}
}
