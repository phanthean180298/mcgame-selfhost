// Open-sourced by BaoLT

// Property numbers of socketed gems, the client's JEWEL_PROP list: 1 strength, 2 agility,
// 3 stamina, 4 intelligence, 5 spirit, 6 luck, 7 to 14 resistances. Luck and the fire and
// ice resistances have no stat on the server, so those gems add nothing.
package character

var gemStats = map[int]int{
	1: PropStrength, 2: PropAgility, 3: PropStamina, 4: PropIntelligence, 5: PropSpirit,
	7: PropResiDizzy, 8: PropResiConfusion, 9: PropResiSleep, 10: PropResiPoison,
	13: PropResiLight, 14: PropResiRage,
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
