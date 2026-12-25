// Where herbs grow. The original data keeps every herb on map 200, which does not exist, with the
// amount of a patch (num, five more or less) and a random place flag. The maps of levels 1 to 7 are
// named in the text of the herb skill. A patch stands beside a character or fish pool of such a map,
// a place players can walk to, and grows somewhere else once it is picked empty.
// Levels 8 to 10 and the named herbs have no map in the original and stay out of the game.
package npc

import (
	"context"
	"math/rand/v2"
	"sync"
	"time"

	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"
)

const (
	herbUnplacedMap = 200
	herbSideStep    = 70
	herbNumSpread   = 5
	herbPlaceTick   = 30 * time.Second
)

var herbMaps = map[int][]int{
	1241: {2, 15},
	1242: {17, 41},
	1243: {34, 27},
	1244: {5, 8},
	1245: {42, 16},
	1246: {7, 35},
	1247: {22, 18},
}

var herbNeighbours = map[int]bool{1: true, 8: true, 10: true, 21: true, 24: true}

type herbSpot struct{ mapID, x, y int }

type herbPatches struct {
	mu   sync.Mutex
	left map[int]int
	data *gamedata.Manager
	show func(npc *models.NpcTemplate, shown bool)
}

func newHerbPatches(data *gamedata.Manager, show func(*models.NpcTemplate, bool)) *herbPatches {
	return &herbPatches{left: map[int]int{}, data: data, show: show}
}

func (h *Handler) StartHerbs(ctx context.Context, show func(npc *models.NpcTemplate, shown bool)) {
	h.herbs = newHerbPatches(h.gameData, show)
	h.herbs.placeMissing()
	go h.herbs.run(ctx)
}

func (p *herbPatches) run(ctx context.Context) {
	ticker := time.NewTicker(herbPlaceTick)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			p.placeMissing()
		}
	}
}

func (p *herbPatches) placeMissing() {
	p.mu.Lock()
	defer p.mu.Unlock()
	for id := range herbMaps {
		if npc := p.data.GetNPC(id); npc != nil && int(npc.PosMapID) == herbUnplacedMap {
			p.grow(npc)
		}
	}
}

func (p *herbPatches) remaining(npcID int) int {
	p.mu.Lock()
	defer p.mu.Unlock()
	return p.left[npcID]
}

func (p *herbPatches) take(picked *models.NpcTemplate) bool {
	p.mu.Lock()
	defer p.mu.Unlock()
	id := picked.GetID()
	now := p.data.GetNPC(id)
	if now == nil || spotOf(now) != spotOf(picked) || p.left[id] <= 0 {
		return false
	}
	p.left[id]--
	if p.left[id] == 0 {
		p.show(now, false)
		p.grow(now)
	}
	return true
}

func (p *herbPatches) grow(npc *models.NpcTemplate) {
	id, old := npc.GetID(), spotOf(npc)
	spots := make([]herbSpot, 0)
	for _, mapID := range herbMaps[id] {
		for _, beside := range p.data.GetNPCsByMapID(mapID) {
			spot := spotOf(beside)
			spot.x += herbSideStep
			if herbNeighbours[int(beside.Type)] && spot != old {
				spots = append(spots, spot)
			}
		}
	}
	if len(spots) == 0 {
		return
	}
	spot := spots[rand.IntN(len(spots))]
	p.left[id] = max(int(npc.Num)-herbNumSpread+rand.IntN(2*herbNumSpread+1), 1)
	if moved := p.data.MoveNPC(id, spot.mapID, spot.x, spot.y); moved != nil {
		p.show(moved, true)
	}
}

func spotOf(npc *models.NpcTemplate) herbSpot {
	return herbSpot{int(npc.PosMapID), int(npc.PosX), int(npc.PosY)}
}
