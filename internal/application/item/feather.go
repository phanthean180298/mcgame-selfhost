// Feathers (item kind 14) set into wing holes, upgraded five to one, or mixed by a formula.
// Types A, B and C fit once and type D twice on each side of a wing, and no side holds one property twice.
package item

import (
	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
)

const (
	FeatherKind           = 14
	FeatherLuckID         = 3021
	FeatherMixLuckID      = 3017
	FeatherUpgradeCount   = 5
	featherLuckStep       = 5
	featherMixLuckStep    = 10
	featherFormulaType    = 1400
	featherTypeA          = 1401
	featherTypeD          = 1404
	FeatherFormulaIngreds = 2
)

var (
	featherUpgradeRates = map[int]int{0: 100, 1: 90, 2: 75, 3: 55}
	featherMixRates     = map[int]int{2: 60, 3: 30}
	featherRemovalCosts = [5]int64{25000, 125000, 700000, 4500000, 40000000}
	featherStats        = map[int]int{
		1: character.PropAttack, 2: character.PropMagicAttack, 3: character.PropHit, 4: character.PropCritical,
		5: character.PropDefense, 6: character.PropResiCritical, 7: character.PropMaxHP, 8: character.PropMaxMP,
		9: character.PropSpeed, 10: character.PropRebornRate, 11: character.PropConfusion, 12: character.PropDizzy,
		13: character.PropPoison, 14: character.PropRage, 15: character.PropSleep, 16: character.PropLight,
		17: character.PropResiConfusion, 18: character.PropResiDizzy, 19: character.PropResiPoison,
		20: character.PropResiRage, 21: character.PropResiSleep, 22: character.PropResiLight,
	}
)

func IsFeather(tpl *models.ItemTemplateTemplate) bool {
	return tpl != nil && int(tpl.Kind) == FeatherKind && int(tpl.Type) >= featherTypeA && int(tpl.Type) <= featherTypeD
}

func IsFeatherFormula(tpl *models.ItemTemplateTemplate) bool {
	return tpl != nil && int(tpl.Type) == featherFormulaType && tpl.NextJewelTid > 0
}

func featherProps(tpl *models.ItemTemplateTemplate) [3][2]int {
	return [3][2]int{{int(tpl.I1), int(tpl.N1)}, {int(tpl.I2), int(tpl.N2)}, {int(tpl.I3), int(tpl.N3)}}
}

func featherPropCount(tpl *models.ItemTemplateTemplate) int {
	count := 0
	for _, prop := range featherProps(tpl) {
		if prop[0] > 0 {
			count++
		}
	}
	return count
}

func FeatherUpgradeRate(tpl *models.ItemTemplateTemplate, luck int) (int, bool) {
	rate, ok := featherUpgradeRates[int(tpl.Color)]
	if !ok || tpl.NextJewelTid <= 0 {
		return 0, false
	}
	return min(100, rate+luck*featherLuckStep), true
}

func FeatherMixRate(product *models.ItemTemplateTemplate, luck int) (int, bool) {
	rate, ok := featherMixRates[featherPropCount(product)]
	return min(100, rate+luck*featherMixLuckStep), ok
}

func FeatherLuckNeeded(rate, step int) int {
	return max(0, (100-rate+step-1)/step)
}

func FeatherLuckLimit(tpl *models.ItemTemplateTemplate) int {
	return FeatherLuckNeeded(featherUpgradeRates[int(tpl.Color)], featherLuckStep)
}

func FeatherMixLuckLimit(product *models.ItemTemplateTemplate) int {
	return FeatherLuckNeeded(featherMixRates[featherPropCount(product)], featherMixLuckStep)
}

func FeatherRemovalCost(tpl *models.ItemTemplateTemplate) (int64, bool) {
	color := int(tpl.Color)
	if color < 0 || color >= len(featherRemovalCosts) {
		return 0, false
	}
	return featherRemovalCosts[color], true
}

func CanSetFeather(wing *item.Item, slot int, feather *models.ItemTemplateTemplate, lookup func(int) *models.ItemTemplateTemplate) bool {
	if slot < 1 || slot > MaxHoles || !isHoleDrilled(wing.Properties, slot) || isHoleJeweled(wing.Properties, slot) {
		return false
	}
	if !IsFeather(feather) || int(feather.Color) > WingColor(wing) {
		return false
	}
	room := 1
	if int(feather.Type) == featherTypeD {
		room = 2
	}
	taken := map[int]bool{}
	for other := 2 - slot%2; other <= MaxHoles; other += 2 {
		tpl := lookup(GetHoleGemTemplateID(wing.Properties, other))
		if tpl == nil {
			continue
		}
		if tpl.Type == feather.Type {
			room--
		}
		for _, prop := range featherProps(tpl) {
			taken[prop[0]] = prop[0] > 0
		}
	}
	for _, prop := range featherProps(feather) {
		if taken[prop[0]] {
			return false
		}
	}
	return room > 0
}

func addFeatherStats(bonuses *character.EquipmentStatBonuses, slot int, tpl *models.ItemTemplateTemplate) {
	if slot%2 == 0 {
		return
	}
	for _, prop := range featherProps(tpl) {
		stat, ok := featherStats[prop[0]]
		if !ok || prop[1] <= 0 {
			continue
		}
		if character.UsesFloatBonus(stat) {
			bonuses.AddFloat(stat, float64(prop[1]))
			continue
		}
		bonuses.AddFlat(stat, prop[1])
	}
}
