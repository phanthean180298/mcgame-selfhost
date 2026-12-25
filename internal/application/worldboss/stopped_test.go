// The event is switched off in the middle of its hour: it ends as it does when the hour is over.
package worldboss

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
	now, watch := at(25, 14, 30), &stage{}
	event := newTest(&now)
	over := event.tick(false, watch)
	if err := event.Enter(1, "a", 1, 50); err != nil {
		t.Fatal(err)
	}
	if _, _, _, err := event.StartFight(1); err != nil {
		t.Fatal(err)
	}
	event.EndFight(1, 100)
	stopAt(t, eventplan.WorldBoss, at(25, 14, 40))
	now = at(25, 14, 41)
	over = event.tick(over, watch)
	event.tick(over, watch)
	if watch.closed != 1 || watch.killed || len(watch.results) != 1 {
		t.Fatalf("the ranking is not paid once: %+v", watch)
	}
	if err := event.Enter(2, "b", 1, 50); err != ErrClosed {
		t.Fatal(err)
	}
}
