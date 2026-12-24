// The clock of the hall: the monsters come two minutes after the doors close, a beaten one returns at another place,
// and everybody goes home when the hall is over, those who are still in a fight as soon as it ends.
package demonhall

import (
	"context"
	"time"

	"mcgame-server/internal/gamedata/models"
)

const (
	leaveAfter = 2 * time.Minute
	clearTime  = 15 * time.Minute
)

type Stage interface {
	Phase(phase Phase)
	Appear(monsters []Monster)
	SendHome()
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
	phase := PhaseAt(now)
	if phase != PhaseAt(before) {
		stage.Phase(phase)
	}
	if phase == Playing {
		if appeared := e.fill(now); len(appeared) > 0 {
			stage.Appear(appeared)
		}
	}
	if e.over(now) {
		stage.SendHome()
	}
	return now
}

func (e *Event) over(now time.Time) bool {
	e.mu.Lock()
	defer e.mu.Unlock()
	home := e.won.Add(leaveAfter)
	if e.won.IsZero() {
		local := now.In(models.GameTimezone)
		home = time.Date(local.Year(), local.Month(), local.Day(), 14, 0, 0, 0, models.GameTimezone)
	}
	return len(e.been) > 0 && !now.Before(home) && now.Before(home.Add(clearTime))
}

func (e *Event) fill(now time.Time) []Monster {
	e.mu.Lock()
	defer e.mu.Unlock()
	e.renew(now)
	appeared := []Monster{}
	if !e.won.IsZero() || len(e.been) == 0 {
		return appeared
	}
	spots := e.spots()
	if len(spots) == 0 {
		return appeared
	}
	if e.monsters == nil {
		for i, npc := range hallPlan {
			e.monsters = append(e.monsters, &Monster{ID: firstMonster + i, NPC: npc, back: now})
		}
	}
	for _, monster := range e.monsters {
		if monster.stands() || now.Before(monster.back) {
			continue
		}
		spot := e.freeSpot(spots)
		monster.X, monster.Y, monster.back = spot[0], spot[1], time.Time{}
		appeared = append(appeared, *monster)
	}
	return appeared
}

func (e *Event) freeSpot(spots [][2]int) [2]int {
	taken := map[[2]int]bool{}
	for _, monster := range e.monsters {
		if monster.stands() {
			taken[[2]int{monster.X, monster.Y}] = true
		}
	}
	free := [][2]int{}
	for _, spot := range spots {
		if !taken[spot] {
			free = append(free, spot)
		}
	}
	if len(free) == 0 {
		free = spots
	}
	return free[e.random(len(free))]
}
