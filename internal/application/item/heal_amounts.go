// How much health and mana a medicine gives back. The plain potions give a fixed amount and work
// everywhere. The brewed medicines give an amount for each level of the character and work only in a
// battle, as their original texts say. Zero for both means that the item cannot be used in a battle.
// Some medicines give a share of the limit, or a share and a fixed amount; outside a battle they work
// on the character that takes them. onlyInBattle lists the rest of what the battle takes, see
// battle_items.go of the combat package. The recipe fields I1 and I2 of a template are ingredients, never amounts.
package item

type perLevelHeal struct{ hp, mp int }

var battleMedicines = map[int]perLevelHeal{
	2425: {hp: 75},
	2426: {mp: 40},
	2428: {hp: 100},
	2429: {mp: 60},
	2681: {mp: 75},
}

var onlyInBattle = map[int]bool{
	29: true, 789: true, 790: true, 805: true, 1480: true, 1481: true, 3399: true, 3400: true,
	1037: true, 1890: true, 3231: true, 2075: true, 2076: true,
	2427: true, 2430: true, 2431: true, 2568: true, 2569: true,
	2432: true, 2433: true, 2434: true, 2435: true, 2436: true, 2437: true, 2438: true, 2439: true,
	2503: true, 2567: true, 2570: true, 2682: true, 2683: true, 2684: true, 2685: true, 2686: true, 2687: true,
}

type shareHeal struct{ hp, hpShare, mp, mpShare int }

var shareMedicines = map[int]shareHeal{
	1136: {hpShare: 30, mpShare: 30},
	1137: {hp: 5000, hpShare: 30},
	1138: {mp: 5000, mpShare: 30},
	3032: {hpShare: 100, mpShare: 100},
	3829: {hpShare: 100, mpShare: 100},
	3297: {mp: 1000},
	3299: {hp: 10000},
}

func IsBattleMedicine(templateID int) bool {
	_, ok := battleMedicines[templateID]
	return ok || onlyInBattle[templateID]
}

func amountsOutside(templateID, maxHP, maxMP int) (hp, mp int) {
	if medicine, ok := shareMedicines[templateID]; ok {
		return medicine.hp + maxHP*medicine.hpShare/100, medicine.mp + maxMP*medicine.mpShare/100
	}
	return potionAmounts(templateID)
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
