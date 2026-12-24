// Checks the doors, the fights, the fall of the king and the prizes of the hall.
package demonhall

import (
	"errors"
	"testing"
	"time"

	"mcgame-server/internal/gamedata/models"
)

type stage struct {
	phases   []Phase
	appeared int
	homes    int
}

func (s *stage) Phase(phase Phase)         { s.phases = append(s.phases, phase) }
func (s *stage) Appear(monsters []Monster) { s.appeared += len(monsters) }
func (s *stage) SendHome()                 { s.homes++ }

func at(hour, minute int) time.Time {
	return time.Date(2026, 12, 25, hour, minute, 0, 0, models.GameTimezone)
}

func newHall(now *time.Time) *Event {
	event := NewEvent(func() [][2]int {
		spots := make([][2]int, 20)
		for i := range spots {
			spots[i] = [2]int{i, i}
		}
		return spots
	})
	event.now, event.random = func() time.Time { return *now }, func(int) int { return 0 }
	return event
}

func TestDoors(t *testing.T) {
	now := at(12, 59)
	event := newHall(&now)
	enter := func(id, team int64, size, level int, want error) {
		t.Helper()
		if err := event.Enter(id, team, size, level); !errors.Is(err, want) {
			t.Fatalf("got %v, want %v", err, want)
		}
	}
	enter(1, 1, 3, 120, ErrClosed)
	now = at(13, 0)
	enter(1, 1, 3, 119, ErrLevel)
	enter(1, 1, 2, 120, ErrTeam)
	enter(1, 1, 3, 120, nil)
	enter(1, 1, 3, 120, ErrBeen)
	for team := int64(2); team <= maxTeams; team++ {
		enter(team, team, 3, 120, nil)
	}
	enter(9, 9, 3, 120, ErrFull)
	enter(10, 1, 3, 120, nil)
	now = at(13, 5)
	enter(11, 1, 3, 120, ErrClosed)
	if !event.MayStay(1) || event.MayStay(11) {
		t.Fatal("only those who went in may stay")
	}
	now = at(13, 0).AddDate(0, 0, 1)
	enter(1, 1, 3, 120, nil)
}

func TestHallUntilTheKingFalls(t *testing.T) {
	now, watch := at(13, 0), &stage{}
	event := newHall(&now)
	if err := event.Enter(1, 1, 3, 150); err != nil {
		t.Fatal(err)
	}
	before := now
	now = at(13, 6)
	before = event.tick(before, watch)
	if watch.appeared != 0 {
		t.Fatal("monsters came too early")
	}
	now = at(13, 7)
	before = event.tick(before, watch)
	if watch.appeared != len(hallPlan) || len(event.Monsters()) != len(hallPlan) {
		t.Fatalf("monsters: %d", watch.appeared)
	}
	king := firstMonster + len(hallPlan) - 1
	if _, err := event.Claim(2, firstMonster); !errors.Is(err, ErrClosed) {
		t.Fatal("a stranger may not fight")
	}
	if _, err := event.Claim(1, firstMonster); err != nil {
		t.Fatal(err)
	}
	if _, err := event.Claim(1, firstMonster); !errors.Is(err, ErrBusy) {
		t.Fatal(err)
	}
	if gone := event.Settle(firstMonster, true); len(gone) != 1 {
		t.Fatal(gone)
	}
	if _, err := event.Claim(1, firstMonster); !errors.Is(err, ErrGone) {
		t.Fatal(err)
	}
	now = at(13, 12)
	before = event.tick(before, watch)
	if watch.appeared != len(hallPlan)+1 {
		t.Fatal("the beaten monster did not return")
	}
	if monster, err := event.Claim(1, king); err != nil || monster.NPC != King {
		t.Fatal(monster, err)
	}
	if gone := event.Settle(king, true); len(gone) != len(hallPlan) || len(event.Monsters()) != 0 {
		t.Fatal("the king takes the others with him")
	}
	now = at(13, 14)
	before = event.tick(before, watch)
	now = at(13, 20)
	before = event.tick(before, watch)
	if watch.homes != 2 || watch.appeared != len(hallPlan)+1 || event.MayStay(1) {
		t.Fatalf("after the king: %+v", watch)
	}
	now = at(14, 0)
	event.tick(before, watch)
	if watch.phases[len(watch.phases)-1] != Closed {
		t.Fatal(watch.phases)
	}
}

func TestPrizesOfTheScripts(t *testing.T) {
	roll := func(value int) func(int) int { return func(int) int { return value - 1 } }
	for _, tc := range []struct{ npc, level, roll, want int }{
		{Elite, 160, 1, 0}, {Commander, 160, 34, badge}, {Commander, 160, 35, 0}, {Commander, 144, 1, 0}, {King, 145, 99, badge}, {King, 145, 100, 0},
	} {
		if got := RewardOf(tc.npc).Badge(tc.level, roll(tc.roll)); got != tc.want {
			t.Fatalf("%+v: got %d", tc, got)
		}
	}
	for _, npc := range hallPlan {
		if lead, _ := SquadOf(npc); len(lead) != 1 || RewardOf(npc).Exp == 0 {
			t.Fatalf("npc %d has no squad or reward", npc)
		}
	}
}
