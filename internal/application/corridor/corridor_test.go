// Open-sourced by BaoLT

// Floors open in order, each bag is paid once, and the rooms follow the floors.
package corridor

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

func (m *memory) Save(_ context.Context, _ int64, _ string, version int, state []byte) (bool, error) {
	if version != m.version {
		return false, nil
	}
	m.version, m.state = m.version+1, state
	return true, nil
}

func TestFloorsPayOnce(t *testing.T) {
	ctx := context.Background()
	service := NewService(&memory{})
	now := time.Date(2026, 12, 24, 9, 0, 0, 0, models.GameTimezone)
	service.now = func() time.Time { return now }
	wants := func(step string, got, want error) {
		t.Helper()
		if !errors.Is(got, want) {
			t.Fatalf("%s: got %v, want %v", step, got, want)
		}
	}

	_, err := service.TakeDaily(ctx, 1)
	wants("daily before any floor", err, ErrNothing)
	wants("skipping a floor", service.Beaten(ctx, 1, 2), ErrFloor)
	for floor := 1; floor <= Floors(); floor++ {
		wants("next floor", service.Beaten(ctx, 1, floor), nil)
		wants("same floor again", service.Beaten(ctx, 1, floor), ErrFloor)
		bag, err := service.TakeOwed(ctx, 1)
		wants("first bag", err, nil)
		if bag != bagsOf(floor).Int("first") {
			t.Fatalf("floor %d paid %d", floor, bag)
		}
		_, err = service.TakeOwed(ctx, 1)
		wants("first bag again", err, ErrNothing)
	}
	wants("a floor past the top", service.Beaten(ctx, 1, Floors()+1), ErrFloor)

	bag, err := service.TakeDaily(ctx, 1)
	wants("daily", err, nil)
	if bag != 6282 {
		t.Fatalf("daily bag %d", bag)
	}
	_, err = service.TakeDaily(ctx, 1)
	wants("daily again", err, ErrTaken)
	wants("return", service.Return(ctx, 1, bag), nil)
	if again, err := service.TakeOwed(ctx, 1); err != nil || again != bag {
		t.Fatalf("returned bag: %d %v", again, err)
	}
	now = now.AddDate(0, 0, 1)
	_, err = service.TakeDaily(ctx, 1)
	wants("daily next day", err, nil)
}

func TestRooms(t *testing.T) {
	for _, test := range []struct{ floor, room int }{{1, 79}, {8, 86}, {9, 79}, {11, 81}} {
		if got := MapOf(test.floor); got != test.room {
			t.Errorf("floor %d is in room %d, want %d", test.floor, got, test.room)
		}
	}
	for _, test := range []struct {
		room, climbed, next int
		err                 error
	}{{79, 0, 0, ErrLocked}, {79, 1, 80, nil}, {80, 1, 0, ErrLocked}, {85, 7, 86, nil}, {86, 7, 79, nil}, {86, 8, 79, nil}, {79, 9, 80, nil}, {10, 9, 0, ErrLocked}} {
		if next, err := Following(test.room, test.climbed); next != test.next || !errors.Is(err, test.err) {
			t.Errorf("after room %d with %d floors: %d %v", test.room, test.climbed, next, err)
		}
	}
}
