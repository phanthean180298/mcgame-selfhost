package monsterheart

import (
	"testing"

	"mcgame-server/internal/domain/rewardbook"
)

func edit(t *testing.T, key string, rows ...rewardbook.Row) error {
	t.Helper()
	t.Cleanup(func() { _ = rewardbook.Apply(nil) })
	return rewardbook.Apply(map[string][]rewardbook.Row{key: rows})
}

func TestFuseRatesFollowThePageWithoutARestart(t *testing.T) {
	if fuseRate(1, 2) != 25 || fuseRate(1, 5) != 100 || fuseRate(5, 2) != 1 || fuseRate(5, 5) != 20 {
		t.Fatal("the starting rates are not those of the game")
	}
	row := rewardbook.Row{"2": 1, "3": 2, "4": 3, "5": 4}
	if err := edit(t, "rate_heart", row, row, row, row, row); err != nil || fuseRate(1, 5) != 4 {
		t.Fatalf("hearts: %v", err)
	}
	if err := edit(t, "rate_heart", row); err == nil || fuseRate(1, 5) != 4 {
		t.Fatal("a table without its colours must be refused")
	}
}
