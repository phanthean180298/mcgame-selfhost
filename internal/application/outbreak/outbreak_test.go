// Checks the hours of the raid, the fights, the chief and the prizes of the scripts.
package outbreak

import (
	"errors"
	"testing"
	"time"

	"mcgame-server/internal/gamedata/models"
)

type stage struct{ opened, appeared, left int }

func (s *stage) Opened()                   { s.opened++ }
func (s *stage) Appear(monsters []Monster) { s.appeared += len(monsters) }
func (s *stage) Leave(monsters []Monster)  { s.left += len(monsters) }

func at(day, hour, minute int) time.Time {
	return time.Date(2026, 12, day, hour, minute, 0, 0, models.GameTimezone)
}

func testRaid(now *time.Time) *Raid {
	raid := NewRaid(func(int) [][2]int {
		spots := make([][2]int, perMap+2)
		for i := range spots {
			spots[i] = [2]int{i, i}
		}
		return spots
	})
	raid.now, raid.random = func() time.Time { return *now }, func(int) int { return 0 }
	return raid
}

func TestHours(t *testing.T) {
	for _, tc := range []struct {
		when time.Time
		want bool
	}{
		{at(20, 19, 0), true}, {at(24, 19, 59), true}, {at(24, 20, 0), false}, {at(24, 18, 59), false},
		{at(25, 19, 30), false}, {at(26, 19, 30), false},
	} {
		if OpenAt(tc.when) != tc.want {
			t.Fatalf("%v: want %v", tc.when, tc.want)
		}
	}
}

func TestRaid(t *testing.T) {
	now, watch := at(24, 19, 0), &stage{}
	raid := testRaid(&now)
	open := raid.tick(false, watch)
	total := len(Maps) * perMap
	if !open || watch.opened != 1 || watch.appeared != total || len(raid.On(11)) != perMap || len(raid.On(9)) != 0 {
		t.Fatalf("%+v", watch)
	}
	first := raid.On(11)[0]
	if _, err := raid.Claim(11, first.ID, 29); !errors.Is(err, ErrLevel) {
		t.Fatal(err)
	}
	if _, err := raid.Claim(12, first.ID, 30); !errors.Is(err, ErrGone) {
		t.Fatal("a monster is met on its own map only")
	}
	if _, err := raid.Claim(11, first.ID, 30); err != nil {
		t.Fatal(err)
	}
	if _, err := raid.Claim(11, first.ID, 30); !errors.Is(err, ErrBusy) {
		t.Fatal(err)
	}
	if gone, _ := raid.Settle(first.ID, false); gone {
		t.Fatal("a lost fight leaves the pirate")
	}
	var chief *Monster
	for i := range chiefEvery {
		target := raid.On(Maps[1+i%2])[0]
		if _, err := raid.Claim(target.MapID, target.ID, 30); err != nil {
			t.Fatal(err)
		}
		_, chief = raid.Settle(target.ID, true)
		if (chief != nil) != (i == chiefEvery-1) {
			t.Fatalf("chief after %d pirates", i+1)
		}
	}
	if chief.NPC != Chief || chief.MapID != chiefMap {
		t.Fatalf("%+v", chief)
	}
	if _, err := raid.Claim(chiefMap, chief.ID, 30); err != nil {
		t.Fatal(err)
	}
	raid.Settle(chief.ID, true)
	if len(raid.On(chiefMap)) != perMap {
		t.Fatal("the chief stays after he is beaten")
	}
	now = at(24, 19, 1)
	raid.tick(true, watch)
	if watch.appeared != total+chiefEvery {
		t.Fatalf("%+v", watch)
	}
	now = at(24, 20, 0)
	if raid.tick(true, watch) || watch.left != total || len(raid.On(11)) != 0 {
		t.Fatalf("%+v", watch)
	}
}

func TestPrizesOfTheScripts(t *testing.T) {
	roll := func(value int) func(int) int { return func(int) int { return value } }
	for _, tc := range []struct{ npc, level, roll, want int }{
		{Pirate, 80, 1, 350}, {Pirate, 80, 2, 0}, {Pirate, 79, 0, 0}, {Chief, 80, 9, 306}, {Chief, 80, 10, 0},
	} {
		if got := RewardOf(tc.npc).MedalFor(tc.level, roll(tc.roll)); got != tc.want {
			t.Fatalf("%+v: got %d", tc, got)
		}
	}
}
