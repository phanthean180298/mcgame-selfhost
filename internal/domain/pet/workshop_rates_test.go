package pet

import (
	"testing"

	"mcgame-server/internal/domain/rewardbook"
)

func edit(t *testing.T, key string, rows ...rewardbook.Row) error {
	t.Helper()
	t.Cleanup(func() { _ = rewardbook.Apply(nil) })
	return rewardbook.Apply(map[string][]rewardbook.Row{key: rows})
}

func TestPetWorkshopRatesFollowThePageWithoutARestart(t *testing.T) {
	top := &Pet{UpgradeNum: 11}
	odds := func(buffed bool) int { value, _ := top.StarOdds(buffed); return value }
	fusion := func() int { value, _ := FusionOdds(3, 2); return value }
	senior := func(color, count int) int { value, _ := SeniorOdds(color, count); return value }
	if odds(false) != 20 || odds(true) != 35 || fusion() != 32 || senior(2, 4) != 50 || senior(3, 16) != 100 || senior(1, 4) != 0 || senior(2, 11) != 0 || LuckStonePercent() != 20 {
		t.Fatal("the starting rates are not those of the game")
	}
	stars := make([]rewardbook.Row, MaxPetStars)
	for i := range stars {
		stars[i] = rewardbook.Row{"rate": 3, "lucky": 4}
	}
	if err := edit(t, "rate_pet_star", stars...); err != nil || odds(false) != 3 || odds(true) != 4 {
		t.Fatalf("stars: %v", err)
	}
	if err := edit(t, "rate_pet_star", stars[1:]...); err == nil || odds(false) != 3 {
		t.Fatal("a table without its last star must be refused")
	}
	if err := edit(t, "rate_pet_fusion", rewardbook.Row{"rate": 100}, rewardbook.Row{"rate": 80}, rewardbook.Row{"rate": 50}, rewardbook.Row{"rate": 41}); err != nil || fusion() != 43 {
		t.Fatalf("fusion: %v", err)
	}
	if err := edit(t, "rate_pet_luck_stone", rewardbook.Row{"rate": 15}); err != nil || LuckStonePercent() != 15 {
		t.Fatalf("lucky stone: %v", err)
	}
}
