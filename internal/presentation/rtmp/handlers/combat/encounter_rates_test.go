package combat

import (
	"testing"

	"mcgame-server/internal/domain/rewardbook"
)

func edit(t *testing.T, key string, rows ...rewardbook.Row) error {
	t.Helper()
	t.Cleanup(func() { _ = rewardbook.Apply(nil) })
	return rewardbook.Apply(map[string][]rewardbook.Row{key: rows})
}

func TestEncounterRatesFollowThePageWithoutARestart(t *testing.T) {
	if lowestEncounterRate() != 0.3 || normalizeEncounterRate(900) != 0.75 {
		t.Fatal("the starting rates are not those of the game")
	}
	if err := edit(t, "rate_encounter", rewardbook.Row{"rate": 10}, rewardbook.Row{"rate": 20}); err != nil || normalizeEncounterRate(50) != 0.1 || normalizeEncounterRate(900) != 0.2 || normalizeEncounterRate(0) != 0 {
		t.Fatalf("encounters: %v", err)
	}
	if err := edit(t, "rate_encounter", rewardbook.Row{"rate": 40}, rewardbook.Row{"rate": 20}); err != nil || normalizeEncounterRate(900) != 0.4 {
		t.Fatalf("a highest rate below the lowest gives way to it: %v", err)
	}
}
