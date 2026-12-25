// Open-sourced by BaoLT

// The clock of the race: monsters and chests that were taken come back at another place.
package mirage

import (
	"context"
	"time"

	"mcgame-server/internal/domain/eventplan"
)

const sendHomeAfter = 2 * time.Minute

type Stage interface {
	Phase(phase Phase)
	Appear(viewers []int64, mapID int, things []Thing)
	SendHome(runners []int64)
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
		e.bringBack(now, stage)
	}
	session, _ := eventplan.Last(eventplan.Mirage, now)
	home := session.Close.Add(sendHomeAfter)
	if phase == Finished && before.Before(home) && !now.Before(home) {
		stage.SendHome(e.everyone())
	}
	return now
}

func (e *Event) everyone() []int64 {
	e.mu.Lock()
	defer e.mu.Unlock()
	ids := make([]int64, 0, len(e.runners))
	for id := range e.runners {
		ids = append(ids, id)
	}
	return ids
}

func (e *Event) bringBack(now time.Time, stage Stage) {
	type show struct {
		viewers []int64
		mapID   int
		things  []Thing
	}
	shows := []show{}
	e.mu.Lock()
	for number := 1; number <= Floors && e.day == dayOf(now); number++ {
		on, returned := e.floors[number], []Thing{}
		for _, thing := range on.things {
			if thing.stands() || now.Before(thing.back) {
				continue
			}
			spot := on.freeSpot(e.random)
			thing.X, thing.Y, thing.back = spot[0], spot[1], time.Time{}
			returned = append(returned, *thing)
		}
		if len(returned) > 0 {
			shows = append(shows, show{e.onFloor(number), MapOf(number), returned})
		}
	}
	e.mu.Unlock()
	for _, one := range shows {
		stage.Appear(one.viewers, one.mapID, one.things)
	}
}
