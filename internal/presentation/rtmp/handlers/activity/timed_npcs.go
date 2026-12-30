// Characters that stand on a map only for some time: players already on the map see them come and go, and those with a
// random place get another one each time they leave, for their next appearance.
package activity

import (
	"context"
	"math/rand/v2"
	"time"

	"mcgame-server/internal/application/mirage"
	"mcgame-server/internal/domain/npcplan"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

const timedTick = 5 * time.Second

func (h *Handler) StartTimedNPCs(ctx context.Context, npcs []*models.NpcTemplate, spots func(mapID int) [][2]int) {
	shown, now := map[*models.NpcTemplate]bool{}, time.Now()
	for _, npc := range npcs {
		if npc == nil || npc.PosMapID <= 0 {
			continue
		}
		shown[npc] = npc.IsActiveAt(now)
		placeNPC(npc, spots)
	}
	h.logger.Info("characters with a time of their own are watched", zap.Int("count", len(shown)))
	go h.runTimedNPCs(ctx, shown, spots)
}

func (h *Handler) runTimedNPCs(ctx context.Context, shown map[*models.NpcTemplate]bool, spots func(mapID int) [][2]int) {
	ticker := time.NewTicker(timedTick)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case now := <-ticker.C:
			for npc, was := range shown {
				active := npc.IsActiveAt(now)
				if active == was {
					continue
				}
				shown[npc] = active
				h.ShowNPC(npc, active)
				if !active {
					placeNPC(npc, spots)
				}
			}
		}
	}
}

func placeNPC(npc *models.NpcTemplate, spots func(mapID int) [][2]int) {
	plan, planned := npcplan.Of(npc.GetID())
	if !planned || !plan.Random {
		return
	}
	if free := spots(int(npc.PosMapID)); len(free) > 0 {
		spot := free[rand.IntN(len(free))]
		npcplan.Move(npc.GetID(), spot[0], spot[1])
	}
}

func (h *Handler) ShowNPC(npc *models.NpcTemplate, active bool) {
	viewers, mapID := h.raidViewers.online(h.isOnline), int(npc.PosMapID)
	if !active {
		h.tellOnMap(viewers, mapID, "onNpcOff", npc.GetID())
		return
	}
	x, y := npc.Spot()
	if view := h.mirageView(mirage.Thing{ID: npc.GetID(), NPC: npc.GetID(), X: x, Y: y}); view != nil {
		h.tellOnMap(viewers, mapID, "onNpcOn", view)
	}
}
