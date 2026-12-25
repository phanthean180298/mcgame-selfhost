package magicweapon

import (
	"testing"

	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
)

func TestSpiritPricesFollowTheClientTable(t *testing.T) {
	for level, want := range map[int]int64{0: 0, 1: 400000, 3: 1440000, 5: 4032000, 7: 9472000, 20: 168192000, 21: 0} {
		if got := SpiritPrice(level); got != want {
			t.Errorf("level %d costs %d, want %d", level, got, want)
		}
	}
	if got := SpiritRefund(2); got != 476800 {
		t.Errorf("refund = %d, want 40%% of 1192000", got)
	}
	if got := TransferPrice(1); got != 40000 {
		t.Errorf("transfer = %d, want 40000", got)
	}
}

func TestLevelGivesTheColor(t *testing.T) {
	for level, want := range map[int]int{0: 1, 3: 1, 4: 2, 6: 2, 7: 3, 9: 3, 10: 4, 12: 4, 13: 5, 20: 5} {
		if got := LevelColorCode(level); got != want {
			t.Errorf("level %d color = %d, want %d", level, got, want)
		}
	}
}

func TestNewWeaponGetsNumbersOfItsRank(t *testing.T) {
	tpl := &models.EquiptTemplateTemplate{Kind: ItemKind, Type: ItemTypeMain, MainPropNum1: 1618, MainPropNum2: 46}
	for rank := 1; rank <= RankSeven; rank++ {
		for _, roll := range []float64{0, 0.5, 0.9999} {
			it := &item.Item{}
			SetRank(it, tpl, rank, func() float64 { return roll })
			for key, full := range map[string]float64{PropKeyMainPropNum1: 1618, PropKeyMainPropNum2: 46} {
				if got := Rank(PropFloat(it, key), full); got != rank {
					t.Errorf("rank %d roll %v: %s = %v shows rank %d", rank, roll, key, PropFloat(it, key), got)
				}
			}
		}
	}
	if Rank(3236, 1618) != 8 || Rank(1456, 1618) != 7 {
		t.Error("the top of rank 7 or rank 8 is not recognised")
	}
}
