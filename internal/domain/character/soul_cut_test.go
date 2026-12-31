// Souls that cut one kind of damage are plain cuts, the soul that cuts all damage is a final cut.
package character

import "testing"

func TestSoulCutsGoToTheRightCut(t *testing.T) {
	bonuses := NewEquipmentStatBonuses()
	ApplyActivePropBonus(&bonuses, ActivePropReduceHurt1, 14)
	ApplyActivePropBonus(&bonuses, ActivePropReduceHurt2, 9)
	ApplyActivePropBonus(&bonuses, ActivePropReduceAll, 8)
	for prop, want := range map[int]float64{PropReduceHurt1: 14, PropReduceHurt2: 9, PropFinalPhysReduce: 8, PropFinalMagicReduce: 8} {
		if got := bonuses.Float[prop]; got != want {
			t.Fatalf("prop %d = %v, want %v", prop, got, want)
		}
	}
}
