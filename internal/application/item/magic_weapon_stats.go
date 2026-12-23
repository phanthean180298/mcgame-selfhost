// Open-sourced by BaoLT

// Stats of worn magic weapons, counted the way the item tooltip shows them: the
// main weapon grows by its level, the refined lines of a sub weapon by its stars.
package item

import (
	"math"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainmw "mcgame-server/internal/domain/magicweapon"
	"mcgame-server/internal/gamedata/models"
)

func aggregateMagicWeaponStats(eq *domainitem.Item, tpl *models.EquiptTemplateTemplate, bonuses *character.EquipmentStatBonuses) {
	for _, main := range []struct {
		typeKey, numKey string
		tplType         int
		tplNum          float64
	}{
		{"mainProp1", domainmw.PropKeyMainPropNum1, int(tpl.MainProp1), float64(tpl.MainPropNum1)},
		{"mainProp2", domainmw.PropKeyMainPropNum2, int(tpl.MainProp2), float64(tpl.MainPropNum2)},
	} {
		propType, num := domainmw.PropInt(eq, main.typeKey), domainmw.PropFloat(eq, main.numKey)
		if propType <= 0 {
			propType = main.tplType
		}
		if num <= 0 {
			num = main.tplNum
		}
		addEquipmentPropBonus(bonuses, propType, int(num*domainmw.MainGrowMultiplier(propType, eq.StarLevel)))
	}

	for _, side := range [][2]string{{"prop1", "propNum1"}, {"prop2", "propNum2"}} {
		addEquipmentPropBonus(bonuses, domainmw.PropInt(eq, side[0]), domainmw.PropInt(eq, side[1]))
	}

	if !domainmw.IsSubTemplate(tpl) {
		return
	}
	lines := domainmw.ParseSubFlag(domainmw.PropString(eq, domainmw.PropKeyFlag))
	growth := 1 + domainmw.SubGrowPercent(eq.StarLevel)/100
	for i := range 3 {
		line := lines.Get(i)
		if line == nil {
			continue
		}
		value := line.PropVal * growth
		statProp := character.EquipmentPropToStat(line.PropType)
		if character.UsesFloatBonus(statProp) {
			bonuses.AddFloat(statProp, value)
			continue
		}
		bonuses.AddFlat(statProp, int(math.Round(value)))
	}
}
