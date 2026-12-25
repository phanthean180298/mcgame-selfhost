// The event is switched off in the middle of its hour: it ends as it does when the hour is over.
package demonhall

import (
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
	now, watch := at(13, 0), &stage{}
	event := newHall(&now)
	if err := event.Enter(1, 1, 3, 150); err != nil {
		t.Fatal(err)
	}
	before := now
	now = at(13, 7)
	before = event.tick(before, watch)
	stopAt(t, eventplan.DemonHall, at(13, 8))
	now = at(13, 9)
	event.tick(before, watch)
	if watch.homes != 1 || event.MayStay(1) || watch.phases[len(watch.phases)-1] != Closed {
		t.Fatalf("%+v", watch)
	}
	if err := event.Enter(2, 2, 3, 150); err != ErrClosed {
		t.Fatal(err)
	}
}
