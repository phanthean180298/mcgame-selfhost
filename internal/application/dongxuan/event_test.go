// Checks the hours, the sign-up, the points of the scripts and what the special invaders do.
package dongxuan

import (
	"context"
	"errors"
	"testing"
	"time"

	"mcgame-server/internal/gamedata/models"
)

func at(day, hour, minute int) time.Time {
	return time.Date(2026, 12, day, hour, minute, 0, 0, models.GameTimezone)
}

func testEvent(now *time.Time) *Event {
	event := NewEvent()
	event.now = func() time.Time { return *now }
	return event
}

func TestPhases(t *testing.T) {
	for _, tc := range []struct {
		when time.Time
		want Phase
	}{
		{at(27, 18, 49), Closed}, {at(27, 18, 50), SignUp}, {at(27, 19, 0), Fighting}, {at(27, 19, 59), Fighting},
		{at(27, 20, 0), Closed}, {at(26, 19, 0), Closed},
	} {
		if got := PhaseAt(tc.when); got != tc.want {
			t.Fatalf("%v: got %v", tc.when, got)
		}
	}
}

func signUp(t *testing.T, event *Event, ids ...int64) {
	t.Helper()
	for _, id := range ids {
		if _, err := event.Reserve(id, MinLevel); err != nil {
			t.Fatal(err)
		}
	}
}

func TestSignUp(t *testing.T) {
	now := at(27, 18, 55)
	event := testEvent(&now)
	if _, err := event.Reserve(1, MinLevel-1); !errors.Is(err, ErrLevel) {
		t.Fatal(err)
	}
	signUp(t, event, 1, 2, 3)
	if event.SideOf(1) != Red || event.SideOf(2) != Blue || event.SideOf(3) != Red {
		t.Fatal("sides are not filled in turn")
	}
	if _, err := event.Reserve(1, MinLevel); !errors.Is(err, ErrSigned) {
		t.Fatal(err)
	}
	if _, err := event.MayEnter(1); !errors.Is(err, ErrNotYet) {
		t.Fatal(err)
	}
	now = at(27, 19, 0)
	if mapID, err := event.MayEnter(2); err != nil || mapID != 530 {
		t.Fatal(mapID, err)
	}
	event.Cancel(2)
	if _, err := event.MayEnter(2); !errors.Is(err, ErrNoSignUp) {
		t.Fatal(err)
	}
	event.Restore(2, Blue)
	if event.SideOf(2) != Blue {
		t.Fatal("a kept sign-up comes back")
	}
	now = at(27, 20, 0)
	if _, err := event.Reserve(9, MinLevel); !errors.Is(err, ErrClosed) {
		t.Fatal(err)
	}
}

func TestPoints(t *testing.T) {
	now := at(27, 19, 0)
	event := testEvent(&now)
	signUp(t, event, 1, 2, 3)
	win := func(npc int, roster ...int64) Outcome {
		t.Helper()
		result, counted := event.Won(npc, roster)
		if !counted {
			t.Fatal("win not counted")
		}
		return result
	}
	win(Doubling, 1)
	win(Plain, 1)
	if red, _, _ := event.Scores(); red != 3 {
		t.Fatalf("doubled plain win: %d", red)
	}
	win(Plain, 1, 3)
	if red, _, _ := event.Scores(); red != 4 {
		t.Fatalf("not doubled unless all have it: %d", red)
	}
	win(Triple, 3)
	win(Triple, 3)
	if result := win(Triple, 3); result.Summon != Purple || result.Count != 10 {
		t.Fatalf("%+v", result)
	}
	now = now.Add(7 * time.Minute)
	for i := range 10 {
		result := win(Purple, 1)
		if (result.Summon == Orange) != (i == 9) {
			t.Fatalf("purple %d: %+v", i+1, result)
		}
	}
	if result := win(Orange, 1); result.Exp != 4.8 || result.Money != 2 || result.Summon != 0 {
		t.Fatalf("%+v", result)
	}
	red, blue, standings := event.Scores()
	if red != 13+30+5 || blue != 0 || standings[0].ID != 1 || standings[0].Score != 3+20+4 {
		t.Fatal(red, blue, standings)
	}
	now = at(27, 20, 0)
	if _, counted := event.Won(Plain, []int64{1}); counted {
		t.Fatal("a win after the end does not count")
	}
}

func TestSpecialInvaders(t *testing.T) {
	now := at(27, 19, 0)
	event := testEvent(&now)
	signUp(t, event, 1, 2)
	for _, npc := range []int{Rousing, Locking, Slowing} {
		event.Won(npc, []int64{1})
	}
	if force, err := event.MayFight(1, Purple); err != nil || force.Attack != 1.15 || force.Slowed {
		t.Fatal(force, err)
	}
	if _, err := event.MayFight(2, Orange); !errors.Is(err, ErrLocked) {
		t.Fatal(err)
	}
	if force, err := event.MayFight(2, Plain); err != nil || force.Attack != 1 || !force.Slowed {
		t.Fatal(force, err)
	}
	now = now.Add(6 * time.Minute)
	if force, err := event.MayFight(2, Orange); err != nil || force.Slowed {
		t.Fatal(force, err)
	}
}

type memory struct {
	version int
	state   []byte
}

func (m *memory) Get(context.Context, int64, string) (int, []byte, error) {
	return m.version, m.state, nil
}

func (m *memory) Save(_ context.Context, _ int64, _ string, version int, state []byte) (bool, error) {
	m.version, m.state = version+1, state
	return true, nil
}

func TestTickets(t *testing.T) {
	tickets, ctx := NewTickets(&memory{}), context.Background()
	if err := tickets.Keep(ctx, 1, "2026-12-27", Blue); err != nil {
		t.Fatal(err)
	}
	if side, err := tickets.SideOn(ctx, 1, "2026-12-27"); err != nil || side != Blue {
		t.Fatal(side, err)
	}
	if side, _ := tickets.SideOn(ctx, 1, "2027-01-03"); side != 0 {
		t.Fatal("a ticket is good for one day")
	}
}

func TestInvaders(t *testing.T) {
	spots := make([][2]int, 60)
	for i := range spots {
		spots[i] = [2]int{i, i}
	}
	raid := NewInvaders(func(int) [][2]int { return spots })
	if arrived := raid.Summon(Purple, 529, 10); len(arrived) != 10 || !raid.Has(arrived[0].ID) || raid.MinLevel() != MinLevel {
		t.Fatal(arrived)
	}
	if len(raid.Clear()) != 10 || len(raid.On(529)) != 0 {
		t.Fatal("the arena is not cleared")
	}
}
