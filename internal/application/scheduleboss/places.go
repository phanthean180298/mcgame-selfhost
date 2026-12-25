// The character table keeps 13 of the bosses on map 200, which does not exist, with their real places. The event list
// of the original names their maps, so they are brought there. Tà Thần would stand where nobody can walk up to it, so
// it stands at the nearest free spot.
package scheduleboss

import (
	domain "mcgame-server/internal/domain/scheduleboss"
	"mcgame-server/internal/gamedata/models"
)

type NPCMover interface {
	GetNPC(id int) *models.NpcTemplate
	MoveNPC(id, mapID, x, y int) *models.NpcTemplate
}

type spot struct{ x, y int }

var freeSpots = map[int]spot{184: {990, 1464}}

func PlaceBosses(configs []domain.BossConfig, npcs NPCMover) {
	for _, cfg := range configs {
		if !cfg.StandsOnMap() || cfg.MapID <= 0 {
			continue
		}
		npc := npcs.GetNPC(cfg.NID)
		if npc == nil || int(npc.PosMapID) == cfg.MapID {
			continue
		}
		at, moved := freeSpots[cfg.NID]
		if !moved {
			at = spot{int(npc.PosX), int(npc.PosY)}
		}
		npcs.MoveNPC(cfg.NID, cfg.MapID, at.x, at.y)
	}
}
