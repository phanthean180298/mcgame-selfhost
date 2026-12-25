// The event is switched off in the middle of its hour: it ends as it does when the hour is over.
package outbreak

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
	now, watch := at(24, 19, 0), &stage{}
	raid := testRaid(&now)
	open := raid.tick(false, watch)
	first := raid.On(11)[0]
	stopAt(t, eventplan.Pirates, at(24, 19, 10))
	now = at(24, 19, 11)
	if raid.tick(open, watch) || watch.left != len(Maps)*perMap || len(raid.On(11)) != 0 {
		t.Fatalf("%+v", watch)
	}
	if _, err := raid.Claim(11, first.ID, 30); err != ErrClosed {
		t.Fatal(err)
	}
}
