// How much health and mana a medicine gives back. The plain potions give a fixed amount and work
// everywhere. The brewed medicines give an amount for each level of the character and work only in a
// battle, as their original texts say. Zero for both means that the item cannot be used in a battle.
// The recipe fields I1 and I2 of a template are ingredients, never amounts.
package item

type perLevelHeal struct{ hp, mp int }

var battleMedicines = map[int]perLevelHeal{
	2425: {hp: 75},
	2426: {mp: 40},
	2428: {hp: 100},
	2429: {mp: 60},
	2681: {mp: 75},
}

func IsBattleMedicine(templateID int) bool {
	_, ok := battleMedicines[templateID]
	return ok
}

func HealAmounts(templateID, level int) (hp, mp int) {
	if medicine, ok := battleMedicines[templateID]; ok {
		return medicine.hp * max(level, 0), medicine.mp * max(level, 0)
	}
	return potionAmounts(templateID)
}

func potionAmounts(templateID int) (hp, mp int) {
	amount, kind, ok := GetPotionHealAmount(templateID)
	switch {
	case ok && kind == PotionHealHP:
		return amount, 0
	case ok && kind == PotionHealMP:
		return 0, amount
	}
	return 0, 0
}
