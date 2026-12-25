// Open-sourced by BaoLT

// The clock of the event. Each round is worked out at once; the client plays the steps one after another.
package tripletown

import (
	"context"
	"maps"
	"time"

	"mcgame-server/internal/domain/eventplan"
)

type Stage interface {
	Phase(phase Phase)
	Steps(members []int64, steps []map[string]interface{})
	Rank(rows []Row)
	Finish(day string, rows []Row)
}

func (p *plaza) eliminate() []map[string]interface{} {
	steps := []map[string]interface{}{}
	for chain := 1; chain <= maxChain; {
		points := p.board.eliminate()
		if points == 0 && !p.board.holes() {
			break
		}
		old := p.direction
		p.board.fill(old)
		if points > 0 {
			p.score += points * chain
			chain++
			if p.turnAfter--; p.turnAfter <= 0 {
				p.turn()
			}
		}
		step := p.board.data()
		maps.Copy(step, p.turnData())
		step["oldDir"] = old
		steps = append(steps, step)
	}
	return steps
}

func (e *Event) Run(ctx context.Context, stage Stage) {
	ticker := time.NewTicker(time.Second)
	defer ticker.Stop()
	phase := PhaseAt(e.now())
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			phase = e.tick(phase, stage)
		}
	}
}

func (e *Event) tick(before Phase, stage Stage) Phase {
	now := e.now()
	phase := PhaseAt(now)
	if phase == Playing || before == Playing {
		e.playRounds(now, stage)
	}
	if before == Playing && phase == Finished {
		stage.Finish(dayOf(now), e.Rank())
	}
	if phase != before {
		stage.Phase(phase)
	}
	return phase
}

func (e *Event) playRounds(now time.Time, stage Stage) {
	session, _ := eventplan.Last(eventplan.TripleTown, now)
	until := now
	if session.Close.Before(now) {
		until = session.Close
	}
	due := int(until.Sub(session.Open.Add(entryTime)) / RoundTime)
	e.mu.Lock()
	if e.day != dayOf(now) || due <= e.round || len(e.plazas) == 0 {
		e.mu.Unlock()
		return
	}
	e.round = due
	type show struct {
		members []int64
		steps   []map[string]interface{}
	}
	shows := make([]show, 0, len(e.plazas))
	for _, one := range e.plazas {
		shows = append(shows, show{one.ids(), one.eliminate()})
	}
	rows := e.rank()
	e.mu.Unlock()
	for _, one := range shows {
		stage.Steps(one.members, one.steps)
	}
	stage.Rank(rows)
}
