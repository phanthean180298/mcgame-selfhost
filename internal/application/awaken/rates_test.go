package awaken

import (
	"testing"

	"mcgame-server/internal/domain/rewardbook"
)

func edit(t *testing.T, key string, rows ...rewardbook.Row) error {
	t.Helper()
	t.Cleanup(func() { _ = rewardbook.Apply(nil) })
	return rewardbook.Apply(map[string][]rewardbook.Row{key: rows})
}

func TestPityFollowsThePageWithoutARestart(t *testing.T) {
	if AwakenPityStepPercent() != 1 {
		t.Fatal("a miss starts with 1")
	}
	if err := edit(t, "rate_awaken_pity", rewardbook.Row{"rate": 3}); err != nil || AwakenPityStepPercent() != 3 {
		t.Fatalf("pity: %v", err)
	}
}
