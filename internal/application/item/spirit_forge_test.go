package item

import (
	"testing"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/item"
)

func TestSpiritPlacesFollowTheClient(t *testing.T) {
	for _, tt := range [][3]int{{1, 100, 0}, {2, 200, 0}, {4, 401, 1}, {4, 403, 2}, {3, 301, 3}, {3, 303, 4}, {3, 305, 5}, {5, 1, -1}} {
		if got := spiritPlace(tt[0], tt[1]); got != tt[2] {
			t.Errorf("place of %v = %d", tt, got)
		}
	}
}

func TestEveryPossibleSpiritStatHasAHighestValue(t *testing.T) {
	for _, stats := range spiritStats {
		for _, stat := range stats {
			for i := 0; i < 200; i++ {
				line := rollSpiritLine(stat)
				if line.Max <= 0 || line.Value <= 0 || line.Value > line.Max {
					t.Fatalf("line = %+v", line)
				}
			}
		}
	}
}

func TestRecastPriceRisesWithLocks(t *testing.T) {
	if price, ok := SpiritRecastPrice([3]bool{true, false, true}); !ok || price != 16 {
		t.Fatalf("price = %d %v", price, ok)
	}
	if _, ok := SpiritRecastPrice([3]bool{true, true, true}); ok {
		t.Fatal("nothing left to change")
	}
}

func TestFullLinesRaiseTheSpiritStats(t *testing.T) {
	it := &item.Item{Properties: map[string]interface{}{
		"flag2": `{"0":{"t":1,"v":3000,"max":3000},"1":{"t":1,"v":1000,"max":1000},"2":{"t":4,"v":100,"max":500}}`,
	}}
	bonuses := character.NewEquipmentStatBonuses()
	aggregateSpiritStats([]*item.Item{it}, &bonuses)
	if got := bonuses.Flat[character.NormalizeCharacterPropType(1)]; got != 4080 {
		t.Fatalf("hp = %d", got)
	}
}

func TestFinalDamageLinesAreFractionsOfOne(t *testing.T) {
	it := &item.Item{Properties: map[string]interface{}{
		"flag2": `{"0":{"t":62,"v":0.015,"max":0.02},"1":{"t":13,"v":0.4,"max":0.5},"2":{"t":2,"v":100,"max":2000}}`,
	}}
	bonuses := character.NewEquipmentStatBonuses()
	aggregateSpiritStats([]*item.Item{it}, &bonuses)
	if got := bonuses.Float[character.PropFinalPhysBonus]; got != 1.5 {
		t.Fatalf("final damage = %v, want 1.5 percent", got)
	}
	if got := bonuses.Float[character.PropCritical]; got != 0.4 {
		t.Fatalf("critical = %v, want 0.4", got)
	}
}
