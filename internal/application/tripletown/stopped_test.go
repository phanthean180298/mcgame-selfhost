// The event is switched off in the middle of its hour: it ends as it does when the hour is over.
package tripletown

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
	now := saturday(12, 40)
	event := &Event{now: func() time.Time { return now }, random: rand.New(rand.NewPCG(1, 2)).IntN}
	leader := Player{ID: 1}
	for _, player := range []Player{leader, {ID: 2}} {
		if err := event.Enter(player, leader, []int64{1, 2}); err != nil {
			t.Fatal(err)
		}
	}
	show := &stage{}
	now = saturday(13, 6)
	phase := event.tick(Playing, show)
	stopAt(t, eventplan.TripleTown, saturday(13, 7))
	now = saturday(13, 8)
	if phase = event.tick(phase, show); phase != Finished || len(show.final) != 1 {
		t.Fatalf("phase %v, final %v", phase, show.final)
	}
	if err := event.Enter(Player{ID: 3}, leader, []int64{1, 2, 3}); err != ErrClosed {
		t.Fatal(err)
	}
	if PhaseAt(saturday(13, 0).AddDate(0, 0, 7)) != Closed {
		t.Fatal("open again a week later")
	}
}
