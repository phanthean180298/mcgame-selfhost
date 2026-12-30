// The secret merchants who wander over the field maps ("Thương Nhân Thần Bí", FestalSearching). Only some of them are
// out at the same time. The first player who deals with one makes them vanish, and another one comes out elsewhere later.
// Source: mc.lezi.com/info.php?id=1764. It gives neither the number nor the wait: both are our own.
package merchants

import (
	"context"
	"slices"
	"sync"
	"time"
)

const (
	AtOnce = 5
	Wait   = 30 * time.Minute
	tick   = 5 * time.Second
)

type Pool struct {
	mu      sync.Mutex
	ids     []int
	usable  func(id int) bool
	setAway func(id int, gone bool)
	pick    func(n int) int
	out     []int
	waiting []time.Time
}

func NewPool(ids []int, usable func(id int) bool, setAway func(id int, gone bool), pick func(n int) int) *Pool {
	for _, id := range ids {
		setAway(id, true)
	}
	return &Pool{ids: ids, usable: usable, setAway: setAway, pick: pick}
}

func (p *Pool) Run(ctx context.Context) {
	ticker := time.NewTicker(tick)
	defer ticker.Stop()
	for {
		p.Fill(time.Now())
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

func (p *Pool) Fill(now time.Time) {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.out = slices.DeleteFunc(p.out, func(id int) bool {
		if p.usable(id) {
			return false
		}
		p.setAway(id, true)
		return true
	})
	p.waiting = slices.DeleteFunc(p.waiting, func(until time.Time) bool { return !now.Before(until) })
	for len(p.out)+len(p.waiting) < AtOnce {
		free := slices.DeleteFunc(slices.Clone(p.ids), func(id int) bool { return slices.Contains(p.out, id) || !p.usable(id) })
		if len(free) == 0 {
			return
		}
		id := free[p.pick(len(free))]
		p.out = append(p.out, id)
		p.setAway(id, false)
	}
}

func (p *Pool) Take(id int, now time.Time) (giveBack func(), taken bool) {
	p.mu.Lock()
	defer p.mu.Unlock()
	at := slices.Index(p.out, id)
	if at < 0 {
		return nil, false
	}
	until := now.Add(Wait)
	p.out = slices.Delete(p.out, at, at+1)
	p.waiting = append(p.waiting, until)
	p.setAway(id, true)
	return func() { p.giveBack(id, until) }, true
}

func (p *Pool) giveBack(id int, until time.Time) {
	p.mu.Lock()
	defer p.mu.Unlock()
	at := slices.IndexFunc(p.waiting, until.Equal)
	if at < 0 || slices.Contains(p.out, id) {
		return
	}
	p.waiting = slices.Delete(p.waiting, at, at+1)
	p.out = append(p.out, id)
	p.setAway(id, false)
}
