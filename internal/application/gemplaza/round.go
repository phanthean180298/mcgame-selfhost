// Open-sourced by BaoLT

// The clock of the event and what the client is shown. A roll is worked out at once; the client plays it.
package gemplaza

import (
	"cmp"
	"context"
	"slices"
	"time"

	"mcgame-server/internal/domain/eventplan"
)

type Standing struct {
	Leader  Player
	Members []Player
	Score   int
	Combo   int
}

type Stage interface {
	Phase(phase Phase)
	Roll(members []int64, pre []interface{})
	Finish(day string, standings []Standing)
	SendHome()
}

const sendHomeAfter = 2 * time.Minute

func stoneData(stone *Stone) map[string]interface{} {
	return map[string]interface{}{
		"index": stone.ID, "sortId": stone.ID - firstID + 1, "npcId": stone.Kind,
		"isDead": stone.Dead, "inBattle": stone.Locked,
	}
}

func stonesData(stones []*Stone) []interface{} {
	list := make([]interface{}, len(stones))
	for i, stone := range stones {
		list[i] = stoneData(stone)
	}
	return list
}

func PlayersData(players []Player) []interface{} {
	list := make([]interface{}, len(players))
	for i, player := range players {
		list[i] = map[string]interface{}{"cid": player.ID, "name": player.Name}
	}
	return list
}

func (e *Event) View(playerID int64) (map[string]interface{}, bool) {
	e.mu.Lock()
	defer e.mu.Unlock()
	home := e.teamOf(playerID)
	if home == nil {
		return nil, false
	}
	state := statePlaying
	if home.over || PhaseAt(e.now()) == Finished {
		state = StateOver
	}
	return map[string]interface{}{
		"state": state, "leaderId": home.leader.ID, "membersArr": PlayersData(home.members),
		"score": home.points.Total, "battleScore": home.points.Battle,
		"comboScore": home.points.Combo, "maxComboNum": home.points.MaxCombo,
		"hulaData": map[string]interface{}{"queue": stonesData(home.row.queue), "pre": stonesData(home.row.pre)},
	}, true
}

func (e *Event) Rank() []Standing {
	e.mu.Lock()
	defer e.mu.Unlock()
	standings := make([]Standing, 0, len(e.teams))
	for _, one := range e.teams {
		standings = append(standings, Standing{Leader: one.leader, Members: slices.Clone(one.members), Score: one.points.Total, Combo: one.points.MaxCombo})
	}
	slices.SortStableFunc(standings, func(a, b Standing) int { return cmp.Compare(b.Score, a.Score) })
	return standings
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
	if phase == Playing {
		e.roll(now, stage)
	}
	if last == Playing && phase == Finished {
		stage.Finish(dayOf(now), e.Rank())
	}
	if phase != last {
		stage.Phase(phase)
	}
	session, _ := eventplan.Last(eventplan.GemPlaza, now)
	if home := session.Close.Add(sendHomeAfter); phase == Finished && before.Before(home) && !now.Before(home) {
		stage.SendHome()
	}
	return now
}

func (e *Event) roll(now time.Time, stage Stage) {
	session, _ := eventplan.Last(eventplan.GemPlaza, now)
	due := min(rounds, 1+int(now.Sub(session.Open.Add(entryTime))/RoundTime))
	type show struct {
		members []int64
		pre     []interface{}
	}
	shows := []show{}
	e.mu.Lock()
	if e.day == dayOf(now) && due > e.round {
		e.round = due
		for _, one := range e.teams {
			if one.over {
				continue
			}
			one.over = one.row.pop(&one.points)
			for id := range one.changes {
				one.changes[id] = changesRound
			}
			shows = append(shows, show{one.ids(), stonesData(one.row.pre)})
		}
	}
	e.mu.Unlock()
	for _, one := range shows {
		stage.Roll(one.members, one.pre)
	}
}
