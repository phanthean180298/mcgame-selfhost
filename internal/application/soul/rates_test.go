package soul

import (
	"testing"

	"mcgame-server/internal/domain/rewardbook"
)

func edit(t *testing.T, key string, rows ...rewardbook.Row) error {
	t.Helper()
	t.Cleanup(func() { _ = rewardbook.Apply(nil) })
	return rewardbook.Apply(map[string][]rewardbook.Row{key: rows})
}

func TestCrystalRatesFollowThePageWithoutARestart(t *testing.T) {
	for i, want := range []int{50, 40, 30, 20} {
		if crystalLightRates.Rate(i) != want {
			t.Errorf("crystal %d starts with %d", i+1, crystalLightRates.Rate(i))
		}
	}
	if err := edit(t, "rate_crystal", rewardbook.Row{"rate": 5}, rewardbook.Row{"rate": 6}, rewardbook.Row{"rate": 7}, rewardbook.Row{"rate": 8}); err != nil || crystalLightRates.Rate(3) != 8 {
		t.Fatalf("crystals: %v", err)
	}
}
