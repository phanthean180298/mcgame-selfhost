// Open-sourced by BaoLT

// Property numbers of socketed gems, the client's JEWEL_PROP list: 1 strength, 2 agility,
// 3 stamina, 4 intelligence, 5 spirit, 6 luck, 7 to 14 resistances. Luck and the fire and
// ice resistances have no stat on the server, so those gems add nothing.
// The resistances of gems in gear count less and less, for each state by itself: 40 points in full, 60 are worth 44, 90 worth
// 47, 135 worth 50 and 300 about 56 (reference folder of Phan, approved on 29 December 2026). Between these points the line is
// straight and it goes on after 300, which is a reading of ours. Stone seals and every other source count in full.
package character

var gemStats = map[int]int{
	1: PropStrength, 2: PropAgility, 3: PropStamina, 4: PropIntelligence, 5: PropSpirit,
	7: PropResiDizzy, 8: PropResiConfusion, 9: PropResiSleep, 10: PropResiPoison,
	13: PropResiLight, 14: PropResiRage,
}

type resistPoint struct{ gems, worth float64 }

var (
	gemResists  = []int{PropResiDizzy, PropResiConfusion, PropResiSleep, PropResiPoison, PropResiLight, PropResiRage}
	resistCurve = []resistPoint{{0, 0}, {40, 40}, {60, 44}, {90, 47}, {135, 50}, {300, 56}}
)

func GemResistWorth(gems float64) float64 {
	last := len(resistCurve) - 1
	for i := 1; i <= last; i++ {
		from, to := resistCurve[i-1], resistCurve[i]
		if gems <= to.gems || i == last {
			return from.worth + (gems-from.gems)*(to.worth-from.worth)/(to.gems-from.gems)
		}
	}
	return gems
}

func (b *EquipmentStatBonuses) WeakenGemResists() {
	for _, stat := range gemResists {
		if gems := b.Float[stat]; gems > 0 {
			b.Float[stat] = GemResistWorth(gems)
		}
	}
}

func (b *EquipmentStatBonuses) AddGem(gemProp int, value float64) {
	stat := gemStats[gemProp]
	switch {
	case stat == 0:
	case UsesFloatBonus(stat):
		b.AddFloat(stat, value)
	default:
		b.AddFlat(stat, int(value))
	}
}
