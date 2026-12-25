// Characters that stand on a map only while their event runs: players already on the map see them come and go.
package activity

import (
	"context"
	"time"

	"mcgame-server/internal/application/mirage"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

const timedTick = 5 * time.Second

func (h *Handler) StartTimedNPCs(ctx context.Context, npcs []*models.NpcTemplate) {
	timed := map[*models.NpcTemplate]bool{}
	for _, npc := range npcs {
		if npc != nil && npc.EventName() != "" {
			timed[npc] = npc.IsActiveAt(time.Now())
		}
	}
	h.logger.Info("event characters found", zap.Int("count", len(timed)))
	go h.runTimedNPCs(ctx, timed)
}

func (h *Handler) runTimedNPCs(ctx context.Context, timed map[*models.NpcTemplate]bool) {
	ticker := time.NewTicker(timedTick)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case now := <-ticker.C:
			for npc, shown := range timed {
				if active := npc.IsActiveAt(now); active != shown {
					timed[npc] = active
					h.showTimedNPC(npc, active)
				}
			}
		}
	}
}

func (h *Handler) showTimedNPC(npc *models.NpcTemplate, active bool) {
	viewers, mapID := h.raidViewers.online(h.isOnline), int(npc.PosMapID)
	if !active {
		h.tellOnMap(viewers, mapID, "onNpcOff", npc.GetID())
		return
	}
	if view := h.mirageView(mirage.Thing{ID: npc.GetID(), NPC: npc.GetID(), X: int(npc.PosX), Y: int(npc.PosY)}); view != nil {
		h.tellOnMap(viewers, mapID, "onNpcOn", view)
	}
}
