// The event is switched off in the middle of its hour: it ends as it does when the hour is over.
package tula

import (
	"testing"
	"time"

	"mcgame-server/internal/application/teamevent"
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
	now, show := at(15, 40, 0), &stage{}
	event := newEvent(&now)
	for id := int64(1); id <= 4; id++ {
		if err := event.Enter(teamevent.Player{ID: id}, 90); err != nil {
			t.Fatal(err)
		}
	}
	before := now
	now = at(16, 5, 0)
	before = event.tick(before, show)
	stopAt(t, eventplan.Tula, at(16, 5, 30))
	now = at(16, 5, 31)
	before = event.tick(before, show)
	if show.ends != 1 || show.winner == 0 || len(show.standings) != 4 {
		t.Fatalf("the prizes of the battle are lost: %+v", show)
	}
	if err := event.Enter(teamevent.Player{ID: 5}, 90); err != ErrClosed {
		t.Fatal(err)
	}
	now = at(16, 7, 31)
	event.tick(before, show)
	if show.homes != 1 || show.ends != 1 {
		t.Fatalf("not sent home once: %+v", show)
	}
}
