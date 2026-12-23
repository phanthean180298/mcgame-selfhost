// Open-sourced by BaoLT

// Floors open in order, training pays by the ten minutes up to its limits, and a taken seat ends with its
// shares kept.
package tower

import (
	"context"
	"errors"
	"testing"
	"time"

	"mcgame-server/internal/gamedata/models"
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

func wants(t *testing.T, step string, got, want error) {
	t.Helper()
	if !errors.Is(got, want) {
		t.Fatalf("%s: got %v, want %v", step, got, want)
	}
}

func setup() (*Service, func(time.Duration)) {
	service := NewService(&memory{})
	now := time.Date(2026, 12, 23, 9, 0, 0, 0, models.GameTimezone)
	service.now = func() time.Time { return now }
	return service, func(step time.Duration) { now = now.Add(step) }
}

func TestClimb(t *testing.T) {
	ctx := context.Background()
	service, _ := setup()
	_, err := service.Challenge(ctx, 1, MinLevel-1)
	wants(t, "level", err, ErrLevel)
	_, err = service.Restart(ctx, 1)
	wants(t, "restart at the bottom", err, ErrNoFloor)
	_, err = service.Beaten(ctx, 1, 2)
	wants(t, "floor two first", err, ErrRetry)
	for floor := 1; floor <= 2; floor++ {
		_, err = service.Beaten(ctx, 1, floor)
		wants(t, "climb", err, nil)
	}
	state, err := service.Restart(ctx, 1)
	wants(t, "restart", err, nil)
	if state.Top != 2 || state.Next() != 1 {
		t.Fatalf("after the restart: %+v", state)
	}
	_, err = service.Beaten(ctx, 1, 1)
	wants(t, "climb again", err, nil)
	_, err = service.Restart(ctx, 1)
	wants(t, "restart twice", err, ErrReset)
}

func TestTraining(t *testing.T) {
	ctx := context.Background()
	service, pass := setup()
	_, err := service.Train(ctx, 1, false)
	wants(t, "no floor", err, ErrNoFloor)
	_, err = service.Beaten(ctx, 1, 1)
	wants(t, "climb", err, nil)
	_, err = service.Train(ctx, 1, false)
	wants(t, "train", err, nil)
	_, err = service.Train(ctx, 1, true)
	wants(t, "train twice", err, ErrBusy)
	_, _, err = service.Take(ctx, 1)
	wants(t, "too early", err, ErrNothing)
	pass(25 * time.Minute)
	award, _, err := service.Take(ctx, 1)
	wants(t, "take", err, nil)
	if award.Shares != 2 || award.Advanced {
		t.Fatalf("award: %+v", award)
	}
	_, _, err = service.Take(ctx, 1)
	wants(t, "take twice", err, ErrNothing)

	_, err = service.Train(ctx, 1, true)
	wants(t, "advanced", err, nil)
	_, err = service.Cancel(ctx, 1)
	wants(t, "cancel advanced", err, ErrTraining)
	pass(7 * time.Hour)
	award, _, err = service.Take(ctx, 1)
	wants(t, "advanced award", err, nil)
	if award.Shares != 36 || !award.Advanced {
		t.Fatalf("advanced award: %+v", award)
	}
	_, err = service.Train(ctx, 1, true)
	wants(t, "advanced twice a day", err, ErrUsed)

	pass(9 * time.Hour)
	_, err = service.Train(ctx, 1, true)
	wants(t, "advanced next day", err, nil)
	pass(time.Hour)
	state, err := service.Evict(ctx, 1)
	wants(t, "evict", err, nil)
	if state.Shares != 6 || state.Training() {
		t.Fatalf("evicted: %+v", state)
	}
	pass(2 * time.Hour)
	_, _, err = service.Take(ctx, 1)
	wants(t, "evicted award", err, nil)
	_, err = service.Train(ctx, 1, false)
	wants(t, "closed", err, ErrClosed)
}

func TestSeats(t *testing.T) {
	rooms := NewRooms()
	now := time.Date(2026, 12, 23, 9, 0, 0, 0, models.GameTimezone)
	wants(t, "sit", rooms.Sit(1, Guest{ID: 1, Start: now}, 0), nil)
	wants(t, "seat taken", rooms.Sit(1, Guest{ID: 2, Start: now}, 0), ErrSeat)
	wants(t, "two seats", rooms.Sit(2, Guest{ID: 1, Start: now}, 0), ErrSeat)
	wants(t, "no such seat", rooms.Sit(6, Guest{ID: 2, Start: now}, 0), ErrSeat)
	if _, taken, open := rooms.Holder(1, now.Add(time.Hour)); !taken || open {
		t.Fatal("seat open too early")
	}
	if _, _, open := rooms.Holder(1, now.Add(2*time.Hour)); !open {
		t.Fatal("seat not open after two hours")
	}
	wants(t, "take over", rooms.Sit(1, Guest{ID: 2, Start: now}, 1), nil)
	if seats, _ := rooms.List(now.Add(7 * time.Hour)); len(seats) != 0 {
		t.Fatalf("seats after six hours: %v", seats)
	}
}
