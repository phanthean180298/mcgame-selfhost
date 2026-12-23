// Open-sourced by BaoLT

// One round from the sign-up to the end, with the refusals and the three tools.
package quizshow

import (
	"testing"
	"time"

	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

type record struct {
	open     []bool
	asked    int
	ranked   int
	finished []Row
}

func (r *record) SignUp(open bool)          { r.open = append(r.open, open) }
func (r *record) Ask([]int64, int, int)     { r.asked++ }
func (r *record) Rank([]Row, map[int64]int) { r.ranked++ }
func (r *record) Finish(rows []Row)         { r.finished = rows }

func TestRound(t *testing.T) {
	stage := &record{}
	source := func() []Question {
		all := make([]Question, Questions+5)
		for i := range all {
			all[i] = Question{ID: i + 1, Right: "B", Choices: "ABCD"}
		}
		return all
	}
	show := NewShow(stage, source, zap.NewNop())
	now := time.Date(2026, 12, 23, 19, 50, 0, 0, models.GameTimezone)
	show.now = func() time.Time { return now }
	wait := func(step time.Duration) {
		for range int(step / time.Second) {
			now = now.Add(time.Second)
			show.tick()
		}
	}
	show.tick()
	if _, _, ok := show.Join(Row{ID: 1}); ok {
		t.Fatal("sign-up before the window")
	}
	wait(5 * time.Minute)
	if left, already, ok := show.Join(Row{ID: 1, Points: 99}); !ok || already || left != signUpTime {
		t.Fatalf("sign-up: %v %v %v", left, already, ok)
	}
	if _, already, _ := show.Join(Row{ID: 1}); !already {
		t.Fatal("signed up twice")
	}
	show.Join(Row{ID: 2})
	wait(signUpTime)
	if stage.asked != 1 || show.Answer(1, "B") != TooEarly {
		t.Fatalf("first question: %+v", stage)
	}
	if _, ok := show.Double(1); !ok {
		t.Fatal("star refused")
	}
	if _, ok := show.Double(1); ok {
		t.Fatal("star twice on one question")
	}
	if wrong, used, ok := show.RemoveWrong(2); !ok || wrong == "B" || used != 1 {
		t.Fatalf("lens: %q %d %v", wrong, used, ok)
	}
	wait(ReadTime)
	if show.Answer(1, "B") != RightAnswer || show.Answer(1, "B") != Answered {
		t.Fatal("answer once")
	}
	if answer, result, used, ok := show.Copy(2, 1); !ok || answer != "B" || result != RightAnswer || used != 1 {
		t.Fatalf("copy: %q %d %d %v", answer, result, used, ok)
	}
	if show.Answer(3, "B") != TooLate {
		t.Fatal("answer without sign-up")
	}
	wait(WriteTime)
	if stage.ranked != 1 || show.Answer(2, "B") != TooLate {
		t.Fatalf("after the first question: %+v", stage)
	}
	wait(restTime + ReadTime)
	if show.Answer(2, "Z") != WrongAnswer {
		t.Fatal("unknown answer")
	}
	show.Leave(2)
	wait(10 * time.Minute)
	if stage.asked != Questions || stage.ranked != Questions || len(stage.finished) != 2 || stage.finished[0].Points != 2 || stage.finished[1].Points != 1 {
		t.Fatalf("end: %+v", stage)
	}
	if len(stage.open) != 2 || stage.open[1] {
		t.Fatalf("sign-up calls: %v", stage.open)
	}
}
