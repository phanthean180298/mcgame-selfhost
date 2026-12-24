// Checks the hours, the shared life, the rest between fights, cheering and the ranking of the world boss.
package worldboss

import (
	"errors"
	"testing"
	"time"

	"mcgame-server/internal/gamedata/models"
)

type stage struct {
	opened, closed int
	killed         bool
	results        []Result
}

func (s *stage) Opened() { s.opened++ }
func (s *stage) Closed(killed bool, results []Result) {
	s.closed++
	s.killed, s.results = killed, results
}

func at(day, hour, minute int) time.Time {
	return time.Date(2026, 12, day, hour, minute, 0, 0, models.GameTimezone)
}

func newTest(now *time.Time) *Event {
	event := NewEvent(func() int64 { return 1000 })
	event.now, event.random = func() time.Time { return *now }, func(int) int { return 50 }
	return event
}

func TestHours(t *testing.T) {
	for _, tc := range []struct {
		when time.Time
		want bool
	}{{at(25, 14, 30), true}, {at(25, 14, 59), true}, {at(25, 15, 0), false}, {at(25, 14, 29), false}, {at(24, 14, 45), false}, {at(28, 14, 45), true}} {
		if OpenAt(tc.when) != tc.want {
			t.Fatalf("%v: want %v", tc.when, tc.want)
		}
	}
}

func TestSharedLifeAndRanking(t *testing.T) {
	now, watch := at(25, 14, 30), &stage{}
	event := newTest(&now)
	if err := event.Enter(1, "a", 1, 50); !errors.Is(err, ErrClosed) {
		t.Fatal(err)
	}
	over := event.tick(false, watch)
	if err := event.Enter(1, "a", 1, 49); !errors.Is(err, ErrLevel) {
		t.Fatal(err)
	}
	for id, class := range map[int64]int{1: 1, 2: 1, 3: 2} {
		if err := event.Enter(id, "x", class, 50); err != nil {
			t.Fatal(err)
		}
	}
	fight := func(id, hurt int64) (int64, bool) {
		if _, _, _, err := event.StartFight(id); err != nil {
			t.Fatal(err)
		}
		return event.EndFight(id, hurt)
	}
	if hp, killed := fight(1, 100); hp != 900 || killed {
		t.Fatal(hp)
	}
	if _, _, _, err := event.StartFight(1); !errors.Is(err, ErrResting) {
		t.Fatal(err)
	}
	event.Relieve(1)
	fight(1, 100)
	if hp, _ := event.EndFight(1, 500); hp != 800 {
		t.Fatal("one fight counts once")
	}
	fight(2, 300)
	if view, _ := event.ViewOf(1); view.Rank != 2 || view.ClassRank != 2 || view.Hurt != 200 || view.HP != 500 || view.Left != 30*time.Minute {
		t.Fatalf("%+v", view)
	}
	if hp, killed := fight(3, 9999); hp != 0 || !killed {
		t.Fatal("the last blow counts only the life that was left")
	}
	over = event.tick(over, watch)
	if !over || !watch.killed || len(watch.results) != 3 || watch.results[0].ID != 3 || watch.results[0].Hurt != 500 || watch.results[1].ID != 2 || watch.results[2].ClassRank != 2 {
		t.Fatalf("%+v", watch)
	}
	now = at(25, 14, 50)
	if over = event.tick(over, watch); !over || watch.opened != 1 || watch.closed != 1 {
		t.Fatal("a beaten boss does not come back the same day")
	}
	now = at(25, 15, 0)
	over = event.tick(over, watch)
	now = at(28, 14, 30)
	event.tick(over, watch)
	if watch.opened != 2 {
		t.Fatal("the next day opens again")
	}
}

func TestCheer(t *testing.T) {
	now := at(25, 14, 30)
	event := newTest(&now)
	event.tick(false, &stage{})
	if err := event.CanCheer(1); !errors.Is(err, ErrOutside) {
		t.Fatal(err)
	}
	_ = event.Enter(1, "a", 1, 50)
	for want := 1; want <= 3; want++ {
		if level, raised := event.Cheer(1); level != want || !raised {
			t.Fatal(level, raised)
		}
	}
	if level, raised := event.Cheer(1); level != 3 || raised {
		t.Fatal("45% fails on a roll of 50")
	}
	if _, _, attack, _ := event.StartFight(1); attack != 1.6 {
		t.Fatal(attack)
	}
	event.random = func(int) int { return 0 }
	event.Cheer(1)
	event.Cheer(1)
	if err := event.CanCheer(1); !errors.Is(err, ErrMaxCheer) {
		t.Fatal(err)
	}
}
