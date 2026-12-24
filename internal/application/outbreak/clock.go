// The clock of the raid: the pirates come at the opening, beaten ones are replaced, and all leave at the end.
package outbreak

import (
	"context"
	"time"
)

type Stage interface {
	Opened()
	Appear(monsters []Monster)
	Leave(monsters []Monster)
}

func (r *Raid) Run(ctx context.Context, stage Stage) {
	ticker := time.NewTicker(time.Second)
	defer ticker.Stop()
	open := false
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			open = r.tick(open, stage)
		}
	}
}

func (r *Raid) tick(wasOpen bool, stage Stage) bool {
	open := r.plan.OpenAt(r.now())
	if open && !wasOpen {
		stage.Opened()
		stage.Appear(r.begin())
	}
	if open {
		if back := r.refill(); len(back) > 0 {
			stage.Appear(back)
		}
	}
	if !open && wasOpen {
		stage.Leave(r.clear())
	}
	return open
}

func (r *Raid) begin() []Monster {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.monsters, r.beaten = nil, 0
	arrived := []Monster{}
	for _, group := range r.plan.Groups {
		for range group.Count {
			if monster := r.add(group.NPC, group.MapID); monster != nil {
				arrived = append(arrived, *monster)
			}
		}
	}
	return arrived
}

func (r *Raid) refill() []Monster {
	r.mu.Lock()
	defer r.mu.Unlock()
	now, back := r.now(), []Monster{}
	for _, monster := range r.monsters {
		if monster.back.IsZero() || now.Before(monster.back) {
			continue
		}
		if r.place(monster) {
			back = append(back, *monster)
		}
	}
	return back
}

func (r *Raid) clear() []Monster {
	r.mu.Lock()
	defer r.mu.Unlock()
	left := []Monster{}
	for _, monster := range r.monsters {
		if monster.back.IsZero() {
			left = append(left, *monster)
		}
	}
	r.monsters = nil
	return left
}
