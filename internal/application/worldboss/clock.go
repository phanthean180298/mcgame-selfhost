// The clock of the boss and what the ranking pays. The event ends when the boss falls or the half hour is over, and
// every place is paid once.
package worldboss

import (
	"context"
	"time"
)

type Result struct {
	Score
	Rank, ClassRank int
	Exp, Money      float64
}

type Stage interface {
	Opened()
	Closed(killed bool, results []Result)
}

func PrizeOf(rank int) float64 {
	switch {
	case rank < 1:
		return 0
	case rank == 1:
		return 10
	case rank <= 3:
		return 8
	case rank <= 10:
		return 6
	default:
		return 4
	}
}

func (e *Event) Run(ctx context.Context, stage Stage) {
	ticker := time.NewTicker(time.Second)
	defer ticker.Stop()
	over := false
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			over = e.tick(over, stage)
		}
	}
}

func (e *Event) tick(over bool, stage Stage) bool {
	due := OpenAt(e.now())
	if due && !over && !e.Open() {
		if e.begin() {
			stage.Opened()
		}
		return false
	}
	if killed, results, ended := e.finish(due); ended {
		stage.Closed(killed, results)
		return due
	}
	return over && due
}

func (e *Event) begin() bool {
	life := e.life()
	if life <= 0 {
		return false
	}
	e.mu.Lock()
	defer e.mu.Unlock()
	e.open, e.hp, e.max = true, life, life
	e.guests, e.inside = map[int64]*guest{}, map[int64]bool{}
	return true
}

func (e *Event) finish(due bool) (killed bool, results []Result, ended bool) {
	e.mu.Lock()
	defer e.mu.Unlock()
	if !e.open || (due && e.hp > 0) {
		return false, nil, false
	}
	e.open = false
	classes := map[int]int{}
	for at, score := range e.ranking() {
		classes[score.Class]++
		prize := PrizeOf(at + 1)
		results = append(results, Result{Score: score, Rank: at + 1, ClassRank: classes[score.Class], Exp: prize, Money: prize})
	}
	return e.hp == 0, results, true
}
