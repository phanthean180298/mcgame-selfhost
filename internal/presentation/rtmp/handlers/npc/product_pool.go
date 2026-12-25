// How much is left at each gathering spot. The amount (num) and the seconds until it comes back (rf)
// are in the character data of the spot. A spot without a return time never runs out.
package npc

import (
	"sync"
	"time"

	"mcgame-server/internal/gamedata/models"
)

type productStock struct {
	left     int
	refillAt time.Time
}

type productPool struct {
	mu     sync.Mutex
	stocks map[int]productStock
}

func newProductPool() *productPool {
	return &productPool{stocks: map[int]productStock{}}
}

func (p *productPool) remaining(npc *models.NpcTemplate, now time.Time) int {
	p.mu.Lock()
	defer p.mu.Unlock()
	return p.current(npc, now).left
}

func (p *productPool) take(npc *models.NpcTemplate, now time.Time) (int, bool) {
	p.mu.Lock()
	defer p.mu.Unlock()
	stock := p.current(npc, now)
	if stock.left <= 0 {
		return 0, false
	}
	if npc.Rf <= 0 {
		return stock.left, true
	}
	stock.left--
	if stock.left == 0 {
		stock.refillAt = now.Add(time.Duration(npc.Rf) * time.Second)
	}
	p.stocks[npc.GetID()] = stock
	return stock.left, true
}

func (p *productPool) putBack(npc *models.NpcTemplate, now time.Time) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if npc.Rf <= 0 {
		return
	}
	stock := p.current(npc, now)
	stock.left = min(stock.left+1, max(int(npc.Num), 1))
	stock.refillAt = time.Time{}
	p.stocks[npc.GetID()] = stock
}

func (p *productPool) current(npc *models.NpcTemplate, now time.Time) productStock {
	full := productStock{left: max(int(npc.Num), 1)}
	stock, known := p.stocks[npc.GetID()]
	if !known || (stock.left <= 0 && !now.Before(stock.refillAt)) {
		return full
	}
	return stock
}
