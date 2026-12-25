// Open-sourced by BaoLT

// The clock of the battlefield. The walking of the soldiers is shown by the client alone; it is told only
// about units that stopped, went on, were hurt or fell.
package tula

import (
	"cmp"
	"context"
	"slices"
	"time"

	"mcgame-server/internal/application/teamevent"
	"mcgame-server/internal/domain/eventplan"
)

const (
	syncEvery     = 3
	healEvery     = 10
	sendHomeAfter = 2 * time.Minute
)

type Standing struct {
	teamevent.Player
	Side  int
	Score int
	PVP   int
}

type Stage interface {
	Phase(phase Phase)
	Start(sides map[int64]int)
	Wave(players []int64, soldiers map[string]interface{})
	Sync(players []int64, changes map[string]interface{})
	Heal(sides map[int64]int)
	End(players []int64, result map[string]interface{})
	Finish(day string, winner int, standings []Standing)
	SendHome(players []int64)
}

func (e *Event) Run(ctx context.Context, stage Stage) {
	ticker := time.NewTicker(time.Second)
	defer ticker.Stop()
	before := e.now()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			before = e.tick(before, stage)
		}
	}
}

func (e *Event) tick(before time.Time, stage Stage) time.Time {
	now := e.now()
	phase, last := PhaseAt(now), PhaseAt(before)
	if phase != last {
		stage.Phase(phase)
	}
	e.mu.Lock()
	calls := e.advance(now, phase)
	session, _ := eventplan.Last(eventplan.Tula, now)
	home := session.Close.Add(sendHomeAfter)
	if phase == Finished && before.Before(home) && !now.Before(home) {
		ids := e.ids(false)
		calls = append(calls, func(stage Stage) { stage.SendHome(ids) })
	}
	e.mu.Unlock()
	for _, call := range calls {
		call(stage)
	}
	return now
}

func (e *Event) advance(now time.Time, phase Phase) (calls []func(Stage)) {
	if e.day != dayOf(now) || e.winner != 0 || (phase != Playing && phase != Finished) {
		return nil
	}
	if phase == Finished {
		if e.field == nil {
			return nil
		}
		return e.finish()
	}
	if e.field == nil {
		e.field = newField(e.random)
		e.split()
		sides := e.sides()
		calls = append(calls, func(stage Stage) { stage.Start(sides) })
	}
	session, _ := eventplan.Last(eventplan.Tula, now)
	seconds := int(now.Sub(session.Open.Add(entryTime)).Seconds())
	ids := e.ids(true)
	if due := 1 + seconds/int(waveTime.Seconds()); due > e.waves {
		e.waves = due
		sent := e.field.wave(now)
		soldiers := map[string]interface{}{"npcA": unitList(sent[Alliance]), "npcB": unitList(sent[Demons])}
		calls = append(calls, func(stage Stage) { stage.Wave(ids, soldiers) })
	}
	e.field.step(now)
	if e.field.hp[Alliance] == 0 || e.field.hp[Demons] == 0 {
		return append(calls, e.finish()...)
	}
	if seconds%syncEvery == 0 {
		if changes := e.changes(); changes != nil {
			calls = append(calls, func(stage Stage) { stage.Sync(ids, changes) })
		}
	}
	if seconds%healEvery == 0 {
		sides := e.sides()
		calls = append(calls, func(stage Stage) { stage.Heal(sides) })
	}
	return calls
}

func (e *Event) finish() []func(Stage) {
	left, right := e.field.hp[Alliance], e.field.hp[Demons]
	e.winner = Alliance
	if left < right || (left == right && e.random() < 0.5) {
		e.winner = Demons
	}
	e.field.hp[enemyOf(e.winner)] = 0
	result := map[string]interface{}{"state": stateOver, "HPA": e.field.hp[Alliance], "HPB": e.field.hp[Demons]}
	day, winner, ids, standings := e.day, e.winner, e.ids(false), e.standings()
	return []func(Stage){
		func(stage Stage) { stage.End(ids, result) },
		func(stage Stage) { stage.Finish(day, winner, standings) },
	}
}

func (e *Event) ids(shown bool) []int64 {
	ids := make([]int64, 0, len(e.players))
	for _, player := range e.players {
		if player.shown || !shown {
			ids = append(ids, player.ID)
		}
	}
	return ids
}

func (e *Event) sides() map[int64]int {
	sides := make(map[int64]int, len(e.players))
	for _, player := range e.players {
		sides[player.ID] = player.side
	}
	return sides
}

func (e *Event) standings() []Standing {
	list := make([]Standing, len(e.players))
	for i, player := range e.players {
		list[i] = Standing{Player: player.Player, Side: player.side, Score: player.score, PVP: player.pvp}
	}
	slices.SortStableFunc(list, func(a, b Standing) int {
		return cmp.Or(cmp.Compare(b.Score, a.Score), cmp.Compare(b.PVP, a.PVP))
	})
	return list
}

func (e *Event) Players() []int64 {
	e.mu.Lock()
	defer e.mu.Unlock()
	return e.ids(true)
}
