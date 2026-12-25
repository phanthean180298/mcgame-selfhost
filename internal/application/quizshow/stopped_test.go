// The event is switched off in the middle of its hour: it ends as it does when the hour is over.
package quizshow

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
	for _, tc := range []struct {
		name  string
		after time.Duration
		paid  int
	}{{"in the sign-up", 2 * time.Minute, 0}, {"in the round", 8 * time.Minute, 1}} {
		eventplan.Reset()
		stage := &record{}
		now := time.Date(2026, 12, 23, 19, 55, 0, 0, eventplan.Zone)
		show := NewShow(stage, func() []Question {
			return []Question{{ID: 1, Right: "B", Choices: "ABCD"}, {ID: 2, Right: "B", Choices: "ABCD"}, {ID: 3, Right: "B", Choices: "ABCD"},
				{ID: 4, Right: "B", Choices: "ABCD"}, {ID: 5, Right: "B", Choices: "ABCD"}, {ID: 6, Right: "B", Choices: "ABCD"},
				{ID: 7, Right: "B", Choices: "ABCD"}, {ID: 8, Right: "B", Choices: "ABCD"}, {ID: 9, Right: "B", Choices: "ABCD"}}
		}, nil)
		show.now = func() time.Time { return now }
		show.tick()
		show.Join(Row{ID: 1})
		for end := now.Add(tc.after); now.Before(end); now = now.Add(time.Second) {
			show.tick()
		}
		stopAt(t, eventplan.Quiz, now)
		show.tick()
		asked := stage.asked
		now = now.Add(time.Minute)
		show.tick()
		if len(stage.finished) != tc.paid || stage.asked != asked {
			t.Errorf("%s: %+v", tc.name, stage)
		}
		if _, _, ok := show.Join(Row{ID: 2}); ok {
			t.Errorf("%s: signed up after the stop", tc.name)
		}
	}
}
