// The clock of the arena. Each second it looks who is there, then decides for every channel on its own. The beaten leave
// first; the chests appear when none of them is on the map any more. Whoever has to leave but is still in a fight is
// asked again a second later. A fight that began before the prizes appear is still decided: only its winner has won.
package treasurearena

import (
	"context"
	"maps"
	"slices"
	"time"
)

type Stage interface {
	Here(id int64) (channel int, here, fighting bool)
	Phase(phase Phase)
	Tell(ids []int64, text string)
	SendHome(ids []int64) (stillThere []int64)
	Appear(viewers []int64, chests []Chest)
	Won(ids []int64)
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
	e.look(now, stage)
	later := []func(){}
	e.mu.Lock()
	for channel, place := range e.rooms {
		if phase == Closed {
			e.dismiss(channel)
			continue
		}
		later = append(later, e.decide(channel, place, phase, stage)...)
	}
	waiting := slices.Collect(maps.Keys(e.leaving))
	e.mu.Unlock()
	for _, act := range later {
		act()
	}
	if len(waiting) > 0 {
		e.keepLeaving(waiting, stage.SendHome(waiting))
	}
	return now
}

func (e *Event) look(now time.Time, stage Stage) {
	type place struct {
		id      int64
		channel int
	}
	e.mu.Lock()
	known := []place{}
	for channel, room := range e.rooms {
		for id := range room.fighters {
			known = append(known, place{id, channel})
		}
	}
	e.mu.Unlock()
	there, fights := map[place]bool{}, map[place]bool{}
	for _, one := range known {
		if channel, here, fighting := stage.Here(one.id); here && channel == one.channel {
			there[one], fights[one] = true, fighting
		}
	}
	e.mu.Lock()
	defer e.mu.Unlock()
	for _, one := range known {
		room := e.rooms[one.channel]
		if room == nil || room.fighters[one.id] == nil {
			continue
		}
		player := room.fighters[one.id]
		player.fighting = fights[one]
		switch {
		case there[one]:
			player.seen = now
		case now.Sub(player.seen) < awayTime:
		case room.started:
			player.out = true
		default:
			delete(room.fighters, one.id)
		}
	}
}

func (e *Event) decide(channel int, place *room, phase Phase, stage Stage) []func() {
	if phase == Entry {
		return nil
	}
	standing, everyone := place.standing(), place.everyone()
	if !place.started {
		if len(standing) < fewestAtAll {
			e.dismiss(channel)
			return []func(){func() {
				stage.Tell(everyone, "Đấu trường cần từ 2 người trở lên, trận này không diễn ra")
			}}
		}
		place.started = true
		return []func(){func() { stage.Tell(everyone, "Cửa đấu trường đã đóng, trận đấu bắt đầu") }}
	}
	acts := []func(){}
	if !place.prizes {
		if len(standing) > 1 && phase != Prizes {
			return nil
		}
		place.prizes = true
	}
	if winners := place.newWinners(); len(winners) > 0 {
		acts = append(acts, func() { stage.Won(winners) })
	}
	for _, id := range place.losers() {
		e.leaving[id] = true
		place.beaten = append(place.beaten, id)
		delete(place.fighters, id)
	}
	if len(standing) == 0 || place.shown && len(place.chests) == 0 {
		e.dismiss(channel)
		return acts
	}
	if !place.shown && !slices.ContainsFunc(place.beaten, func(id int64) bool { return e.leaving[id] }) {
		place.shown = true
		e.fill(place)
		chests := place.closedChests()
		acts = append(acts, func() {
			stage.Tell(standing, "Bảo vật đã xuất hiện, hãy mở rương trước người khác")
			stage.Appear(standing, chests)
		})
	}
	return acts
}

func (r *room) newWinners() []int64 {
	ids := []int64{}
	for _, id := range r.standing() {
		if player := r.fighters[id]; !player.won && !player.fighting {
			player.won = true
			ids = append(ids, id)
		}
	}
	return ids
}

func (e *Event) dismiss(channel int) {
	for id := range e.rooms[channel].fighters {
		e.leaving[id] = true
	}
	delete(e.rooms, channel)
}

func (e *Event) keepLeaving(asked, stillThere []int64) {
	e.mu.Lock()
	defer e.mu.Unlock()
	for _, id := range asked {
		if !slices.Contains(stillThere, id) {
			delete(e.leaving, id)
		}
	}
}
