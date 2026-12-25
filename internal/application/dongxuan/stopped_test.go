// The event is switched off in the middle of its hour: it ends as it does when the hour is over.
package dongxuan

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
	now := time.Date(2026, 12, 27, 18, 55, 0, 0, eventplan.Zone)
	event := NewEvent()
	event.now = func() time.Time { return now }
	if _, err := event.Reserve(1, 60); err != nil {
		t.Fatal(err)
	}
	stopAt(t, eventplan.Arena, now.Add(time.Minute))
	now = now.Add(10 * time.Minute)
	if _, err := event.MayEnter(1); err != ErrClosed {
		t.Fatal(err)
	}
	if _, paid := event.Won(Plain, []int64{1}); paid || event.Left() != 0 {
		t.Fatal("a win after the stop is paid")
	}
}
