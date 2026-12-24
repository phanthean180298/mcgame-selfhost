// Open-sourced by BaoLT

// Adds a feature bonus whose value is already the number the client shows to the player, so rates are
// percentage points and are never scaled up the way small table fractions are.
package character

import "math"

func (b *EquipmentStatBonuses) AddShown(featureProp int, value float64) {
	stat := NormalizeCharacterPropType(featureProp)
	if stat == 0 || value == 0 {
		return
	}
	if UsesFloatBonus(stat) || KeepsFraction(stat) {
		b.AddFloat(stat, value)
		return
	}
	b.AddFlat(stat, int(math.Round(value)))
}
