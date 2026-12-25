package scheduleboss

import (
	"testing"

	domain "mcgame-server/internal/domain/scheduleboss"
	"mcgame-server/internal/gamedata/models"
)

type npcTable map[int]*models.NpcTemplate

func (n npcTable) GetNPC(id int) *models.NpcTemplate { return n[id] }

func (n npcTable) MoveNPC(id, mapID, x, y int) *models.NpcTemplate {
	n[id] = &models.NpcTemplate{ID: int64(id), PosMapID: float64(mapID), PosX: float64(x), PosY: float64(y)}
	return n[id]
}

func TestPlaceBosses(t *testing.T) {
	npcs := npcTable{}
	for _, id := range []int{182, 184, 706, 2262} {
		npcs[id] = &models.NpcTemplate{ID: int64(id), PosMapID: 200, PosX: 1500, PosY: 1400}
	}
	npcs[706].PosMapID = 4
	PlaceBosses([]domain.BossConfig{
		{NID: 182, MapID: 42, Kind: domain.Ground, Tier: domain.TierMythic, IsActive: true},
		{NID: 184, MapID: 22, Kind: domain.Ground, Tier: domain.TierMythic, IsActive: true},
		{NID: 706, MapID: 4, Kind: domain.Ground, Tier: domain.TierNormal, IsActive: true},
		{NID: 2262, MapID: 9, Kind: "daily_only", Tier: domain.TierMythic, IsActive: true},
		{NID: 999, MapID: 9, Kind: domain.Ground, Tier: domain.TierNormal, IsActive: true},
	}, npcs)
	want := map[int][3]float64{182: {42, 1500, 1400}, 184: {22, 990, 1464}, 706: {4, 1500, 1400}, 2262: {200, 1500, 1400}}
	for id, place := range want {
		if npc := npcs[id]; [3]float64{npc.PosMapID, npc.PosX, npc.PosY} != place {
			t.Errorf("boss %d stands at %v %v %v, want %v", id, npc.PosMapID, npc.PosX, npc.PosY, place)
		}
	}
}
