// The event is switched off in the middle of its hour: it ends as it does when the hour is over.
package mirage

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
	now := at(3, 14, 31)
	event := NewEvent(func(int) [][2]int { return ParseSpots("1,1|2,2|3,3|4,4|5,5|6,6|7,7|8,8|9,9|10,10|11,11|12,12|13,13") })
	event.now = func() time.Time { return now }
	if _, err := event.Start(teamevent.Player{ID: 1}, 50); err != nil {
		t.Fatal(err)
	}
	stopAt(t, eventplan.Mirage, at(3, 14, 40))
	show, before := &stage{}, now
	now = at(3, 14, 41)
	before = event.tick(before, show)
	if _, err := event.Start(teamevent.Player{ID: 2}, 50); err != ErrNotYet || PhaseAt(now) != Finished {
		t.Fatal(err)
	}
	now = at(3, 14, 43)
	event.tick(before, show)
	if show.homes != 1 {
		t.Fatalf("%+v", show)
	}
}
