package npc

import (
	"testing"

	domainfarm "mcgame-server/internal/domain/farm"
	"mcgame-server/internal/gamedata/models"
)

func TestOreSpotsGiveTheMaterialOfTheirSubType(t *testing.T) {
	cases := []struct {
		name      string
		npc       models.NpcTemplate
		item      int
		vigor     int
		isProduct bool
	}{
		{"common ore", models.NpcTemplate{Type: 4, SubType: "7"}, 7, 1, true},
		{"rare metal", models.NpcTemplate{Type: 4, SubType: "24"}, 24, 2, true},
		{"travelling merchant", models.NpcTemplate{Type: 4, SubType: "-1"}, 0, 1, false},
		{"no sub type", models.NpcTemplate{Type: 4}, 0, 1, false},
		{"chest", models.NpcTemplate{Type: 24, SubType: "2"}, 0, 1, true},
		{"other kind", models.NpcTemplate{Type: 10, SubType: "24"}, 0, 1, false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := oreItem(&tc.npc); got != tc.item {
				t.Fatalf("item = %d, want %d", got, tc.item)
			}
			if got := vigorCostOf(&tc.npc); got != tc.vigor {
				t.Fatalf("vigor = %d, want %d", got, tc.vigor)
			}
			if got := isProductNPC(&tc.npc); got != tc.isProduct {
				t.Fatalf("isProductNPC = %v, want %v", got, tc.isProduct)
			}
		})
	}
}

func TestOreColorIsTheDrawnLevelMinusOne(t *testing.T) {
	h := &Handler{}
	if got := h.drawOreColor(func(int) int { return 0 }); got != 0 {
		t.Fatalf("lowest roll gives colour %d, want 0", got)
	}
	if got := h.drawOreColor(func(total int) int { return total - 1 }); got != 5 {
		t.Fatalf("highest roll gives colour %d, want 5", got)
	}
	h.SetOreLevelWeights(func() domainfarm.LevelWeights { return domainfarm.LevelWeights{0, 0, 1, 0, 0, 0} })
	if got := h.drawOreColor(func(int) int { return 0 }); got != 2 {
		t.Fatalf("only level 3 allowed gives colour %d, want 2", got)
	}
}
