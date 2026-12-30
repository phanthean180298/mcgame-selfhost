package magicweapon

import (
	"testing"

	"mcgame-server/internal/domain/rewardbook"
)

func edit(t *testing.T, key string, rows ...rewardbook.Row) error {
	t.Helper()
	t.Cleanup(func() { _ = rewardbook.Apply(nil) })
	return rewardbook.Apply(map[string][]rewardbook.Row{key: rows})
}

func TestLineColoursFollowThePageWithoutARestart(t *testing.T) {
	bounds := ActivateMWProRange{ValMin: 10, Top0: 20, Top1: 30, Top2: 40, Top3: 50, ValMax: 50}
	if rollLineValue(bounds, 97, 0) == 50 || rollLineValue(bounds, 98, 0) != 50 {
		t.Fatal("the best colour starts with 2 in 100")
	}
	if err := edit(t, "rate_weapon_line", rewardbook.Row{"first": 10, "second": 10, "third": 10, "best": 70}); err != nil || rollLineValue(bounds, 30, 0) != 50 || rollLineValue(bounds, 29, 0) == 50 {
		t.Fatalf("lines: %v", err)
	}
	if err := edit(t, "rate_weapon_line", rewardbook.Row{"first": 10, "second": 10, "third": 10, "best": 7}); err == nil || rollLineValue(bounds, 30, 0) != 50 {
		t.Fatal("chances that do not make 100 must be refused")
	}
}
