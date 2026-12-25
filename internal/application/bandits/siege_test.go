// Checks when a guild is picked, the ten wins and the hour of the bandits.
package bandits

import (
	"testing"
	"time"

	"mcgame-server/internal/gamedata/models"
)

func TestSiege(t *testing.T) {
	now := time.Date(2026, 12, 25, 11, 0, 0, 0, models.GameTimezone)
	siege := NewSiege()
	siege.now = func() time.Time { return now }
	if siege.Due() {
		t.Fatal("too early")
	}
	now = now.Add(time.Hour)
	if !siege.Due() || siege.Due() {
		t.Fatal("one guild is picked at twelve")
	}
	siege.Begin(7)
	if _, counted := siege.Won(8); counted {
		t.Fatal("another guild cannot win")
	}
	for i := range Wins {
		if left, counted := siege.Won(7); !counted || left != Wins-1-i {
			t.Fatal(left, counted)
		}
	}
	now = now.Add(siegeTime)
	if _, lost := siege.Lost(); lost || siege.Guild() != 0 {
		t.Fatal("a guild that won loses nothing")
	}
	now = now.Add(time.Hour)
	if !siege.Due() {
		t.Fatal("the next guild is picked at fourteen")
	}
	siege.Begin(9)
	if _, lost := siege.Lost(); lost {
		t.Fatal("the hour is not over")
	}
	now = now.Add(siegeTime)
	if _, counted := siege.Won(9); counted {
		t.Fatal("a win after the hour does not count")
	}
	if guild, lost := siege.Lost(); !lost || guild != 9 {
		t.Fatal(guild, lost)
	}
	if _, lost := siege.Lost(); lost {
		t.Fatal("the money is taken once")
	}
}
