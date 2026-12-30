package fairy

import (
	"testing"

	"mcgame-server/internal/domain/rewardbook"
)

func edit(t *testing.T, key string, rows ...rewardbook.Row) error {
	t.Helper()
	t.Cleanup(func() { _ = rewardbook.Apply(nil) })
	return rewardbook.Apply(map[string][]rewardbook.Row{key: rows})
}

func TestCritRatesFollowThePageWithoutARestart(t *testing.T) {
	if critRates.Rate(0) != 5 || critRates.Rate(1) != 1 {
		t.Fatal("the starting rates are not those of the game")
	}
	if err := edit(t, "rate_fairy_crit", rewardbook.Row{"rate": 50}, rewardbook.Row{"rate": 50}); err != nil || rollCrit(true) == 0 {
		t.Fatalf("with 50 and 50 every growth is critical: %v", err)
	}
	if err := edit(t, "rate_fairy_crit", rewardbook.Row{"rate": 0}, rewardbook.Row{"rate": 0}); err != nil || rollCrit(true) != 0 {
		t.Fatalf("with nothing no growth is critical: %v", err)
	}
	if err := edit(t, "rate_fairy_crit", rewardbook.Row{"rate": 51}, rewardbook.Row{"rate": 0}); err == nil || rollCrit(true) != 0 {
		t.Fatal("more than half must be refused")
	}
}
