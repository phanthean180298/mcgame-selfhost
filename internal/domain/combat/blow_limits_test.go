package combat

import (
	"testing"

	"mcgame-server/internal/domain/rewardbook"
)

func TestTheTwelfthBlowNeedsMoreThan120Chain(t *testing.T) {
	limits := currentBlowLimits()
	for _, c := range []struct {
		chain          float64
		plain, growing int
	}{{50, 11, 11}, {100, 11, 11}, {120, 11, 11}, {120.01, 11, 12}, {124.9, 11, 12}, {125, 11, 13}, {300, 11, 13}} {
		if plain, growing := limits.plain.blows(c.chain), limits.growing.blows(c.chain); plain != c.plain || growing != c.growing {
			t.Errorf("chain %v: %d and %d blows, want %d and %d", c.chain, plain, growing, c.plain, c.growing)
		}
	}
}

func TestAFightKeepsTheBlowLimitsItBeganWith(t *testing.T) {
	t.Cleanup(func() { _ = blowRates.Set(nil) })
	old := NewBattle(BattleTypePVE, 1)
	if err := blowRates.Set(rewardbook.Rows(blowFields, []float64{11, 120, 0}, []float64{13, 120, 125})); err != nil {
		t.Fatal(err)
	}
	if got := old.blowLimits.plain.blows(130); got != 11 {
		t.Errorf("running fight: %d blows, want 11", got)
	}
	fresh := NewBattle(BattleTypePVE, 1).blowLimits
	if got := fresh.plain.blows(130); got != 12 {
		t.Errorf("new fight: %d blows, want 12", got)
	}
	if got := fresh.growing.blows(130); got != mostBlows {
		t.Errorf("no chain is longer than %d, got %d", mostBlows, got)
	}
}
