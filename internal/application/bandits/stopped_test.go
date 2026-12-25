// The event is switched off in the middle of its hour: it ends as it does when the hour is over.
package bandits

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
	now := time.Date(2026, 12, 25, 12, 0, 0, 0, eventplan.Zone)
	siege := NewSiege()
	siege.now = func() time.Time { return now }
	if !siege.Due() {
		t.Fatal("not due")
	}
	siege.Begin(7)
	if _, off := siege.CalledOff(); off {
		t.Fatal("called off while it runs")
	}
	now = now.Add(20 * time.Minute)
	stopAt(t, eventplan.GuildRaid, now)
	if guild, off := siege.CalledOff(); !off || guild != 7 {
		t.Fatal(guild, off)
	}
	now = now.Add(2 * time.Hour)
	if _, lost := siege.Lost(); lost || siege.Due() {
		t.Fatal("a stopped raid takes no money and does not come again")
	}
}
