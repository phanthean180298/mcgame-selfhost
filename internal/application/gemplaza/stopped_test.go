// The event is switched off in the middle of its hour: it ends as it does when the hour is over.
package gemplaza

import (
	"math/rand/v2"
	"testing"
	"time"

	"mcgame-server/internal/domain/eventplan"
)

func stopAt(t *testing.T, code string, when time.Time) {
	t.Helper()
	plan := eventplan.Of(code)
	plan.StoppedAt = when
	eventplan.Set(map[string]eventplan.Plan{code: plan})
	t.Cleanup(eventplan.Reset)
}

func TestStoppedInTheMiddle(t *testing.T) {
	at := func(hour, minute int) time.Time { return time.Date(2026, 12, 27, hour, minute, 0, 0, eventplan.Zone) }
	now := at(14, 25)
	event := &Event{now: func() time.Time { return now }, random: rand.New(rand.NewPCG(1, 2)).IntN}
	leader := Player{ID: 1}
	for _, player := range []Player{leader, {ID: 2}} {
		if err := event.Enter(player, 60, leader, []int64{1, 2}); err != nil {
			t.Fatal(err)
		}
	}
	show, before := &stage{}, now
	now = at(14, 31)
	before = event.tick(before, show)
	stopAt(t, eventplan.GemPlaza, at(14, 32))
	now = at(14, 33)
	before = event.tick(before, show)
	if len(show.final) != 1 || show.phases[len(show.phases)-1] != Finished {
		t.Fatalf("%+v", show)
	}
	if err := event.Enter(Player{ID: 3}, 60, leader, []int64{1, 2, 3}); err != ErrClosed {
		t.Fatal(err)
	}
	now = at(14, 35)
	event.tick(before, show)
	if show.homes != 1 || len(show.final) != 1 {
		t.Fatalf("%+v", show)
	}
}
