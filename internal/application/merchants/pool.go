// The secret merchants who wander over the field maps ("Thương Nhân Thần Bí", FestalSearching). Only some of them are
// out at the same time. The first player who deals with one makes them vanish, and another one comes out elsewhere later.
// Source: mc.lezi.com/info.php?id=1764. It gives neither the number nor the
// wait: both are our own and may change while the server runs. A merchant nobody finds may move on
// after the time to stay. Every appearance has a reference of its own, and one
// reference pays out only once, also when the answer of the database was lost and the merchant came back.
package merchants

import (
	"context"
	"fmt"
	"slices"
	"sync"
	"time"
)

const tick = 5 * time.Second

type Limits struct {
	AtOnce int
	Wait   time.Duration
	Stay   time.Duration
}

type Pool struct {
	mu      sync.Mutex
	ids     []int
	usable  func(id int) bool
	setAway func(id int, gone bool)
	pick    func(n int) int
	limits  func() Limits
	out     []int
	refs    map[int]string
	since   map[int]time.Time
	found   []time.Time
}

func NewPool(ids []int, usable func(id int) bool, setAway func(id int, gone bool), pick func(n int) int, limits func() Limits) *Pool {
	for _, id := range ids {
		setAway(id, true)
	}
	return &Pool{ids: ids, usable: usable, setAway: setAway, pick: pick, limits: limits, refs: map[int]string{}, since: map[int]time.Time{}}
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
	limits, left := p.limits(), []int{}
	p.out = slices.DeleteFunc(p.out, func(id int) bool {
		isLate := limits.Stay > 0 && now.Sub(p.since[id]) >= limits.Stay
		if p.usable(id) && !isLate {
			return false
		}
		left = append(left, id)
		p.setAway(id, true)
		return true
	})
	p.found = slices.DeleteFunc(p.found, func(at time.Time) bool { return now.Sub(at) >= limits.Wait })
	for len(p.out) > 0 && len(p.out)+len(p.found) > limits.AtOnce {
		last := len(p.out) - 1
		p.setAway(p.out[last], true)
		p.out = p.out[:last]
	}
	for len(p.out)+len(p.found) < limits.AtOnce {
		free := slices.DeleteFunc(slices.Clone(p.ids), func(id int) bool { return slices.Contains(p.out, id) || !p.usable(id) })
		if len(free) == 0 {
			return
		}
		if others := slices.DeleteFunc(slices.Clone(free), func(id int) bool { return slices.Contains(left, id) }); len(others) > 0 {
			free = others
		}
		id := free[p.pick(len(free))]
		p.out = append(p.out, id)
		p.since[id] = now
		p.refs[id] = fmt.Sprintf("%d-%d", id, now.UnixNano())
		p.setAway(id, false)
	}
}

func (p *Pool) Take(id int, now time.Time) (reference string, giveBack func(), taken bool) {
	p.mu.Lock()
	defer p.mu.Unlock()
	at := slices.Index(p.out, id)
	if at < 0 {
		return "", nil, false
	}
	p.out = slices.Delete(p.out, at, at+1)
	p.found = append(p.found, now)
	p.setAway(id, true)
	return p.refs[id], func() { p.giveBack(id, now) }, true
}

func (p *Pool) giveBack(id int, foundAt time.Time) {
	p.mu.Lock()
	defer p.mu.Unlock()
	at := slices.IndexFunc(p.found, foundAt.Equal)
	if at < 0 || slices.Contains(p.out, id) {
		return
	}
	p.found = slices.Delete(p.found, at, at+1)
	p.out = append(p.out, id)
	p.setAway(id, false)
}
