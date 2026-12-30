// Characters that stand on a map only for some time: players already on the map see them come and go, and those with a
// random place, or with several chosen ones, get another each time they leave, for their next appearance. When the admin
// page changes the places, the person moves at once.
package activity

import (
	"context"
	"math/rand/v2"
	"slices"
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
	ticker, chosen := time.NewTicker(timedTick), map[*models.NpcTemplate]npcplan.Plan{}
	for npc := range shown {
		chosen[npc], _ = npcplan.Of(npc.GetID())
	}
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case now := <-ticker.C:
			for npc, was := range shown {
				active := npc.IsActiveAt(now)
				plan, _ := npcplan.Of(npc.GetID())
				if !samePlaces(plan, chosen[npc]) {
					chosen[npc] = plan
					if was {
						h.ShowNPC(npc, false)
					}
					placeNPC(npc, spots)
					was = false
				}
				if active == was {
					shown[npc] = active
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
	if !planned || !plan.Random && len(plan.Spots) == 0 {
		npcplan.Unmove(npc.GetID())
		return
	}
	free := plan.Spots
	if len(free) == 0 {
		free = spots(int(npc.PosMapID))
	}
	if len(free) > 0 {
		spot := free[rand.IntN(len(free))]
		npcplan.Move(npc.GetID(), spot[0], spot[1])
	}
}

func samePlaces(a, b npcplan.Plan) bool {
	return a.Random == b.Random && slices.Equal(a.Spots, b.Spots)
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
