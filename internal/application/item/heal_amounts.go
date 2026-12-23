// How much health and mana an item gives back when it is used in a battle. Zero for both means that
// the item cannot be used there.
package item

import "mcgame-server/internal/gamedata"

func HealAmounts(data *gamedata.Manager, templateID int) (hp, mp int) {
	if data != nil {
		if tpl := data.GetItem(templateID); tpl != nil && (tpl.I1 > 0 || tpl.I2 > 0) {
			return max(int(tpl.I1), 0), max(int(tpl.I2), 0)
		}
	}
	amount, kind, ok := GetPotionHealAmount(templateID)
	switch {
	case ok && kind == PotionHealHP:
		return amount, 0
	case ok && kind == PotionHealMP:
		return 0, amount
	}
	return 0, 0
}
