// Checks that pools and herbs give items of their own level.
package npc

import (
	"slices"
	"testing"

	"mcgame-server/internal/gamedata/models"
)

func TestGatheringRewardsFollowLevel(t *testing.T) {
	for level := 1; level <= 10; level++ {
		npc := &models.NpcTemplate{ID: 1, Lv: float64(level)}
		for range 50 {
			if got := fishingRewardTemplateIDForNPC(npc); !slices.Contains(fishByLevel[level-1], got) {
				t.Fatalf("level %d pool gave fish %d", level, got)
			}
			if got := herbRewardTemplateIDForNPC(npc); !slices.Contains(herbByLevel[level-1], got) {
				t.Fatalf("level %d herb gave %d", level, got)
			}
		}
	}
	for npcID, want := range map[int]int{1256: 2691, 1270: 2806} {
		if got := herbRewardTemplateIDForNPC(&models.NpcTemplate{ID: int64(npcID), Lv: 2}); got != want {
			t.Fatalf("herb npc %d gave %d, want %d", npcID, got, want)
		}
	}
}
