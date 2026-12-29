// Open-sourced by BaoLT

// Equipment stat aggregation: collects flat and percentage bonuses
// from all equipped items including inlaid gems.
//
// Gem prop_type mapping (item_template.prop_type for type=503):
//
//	1 = Lực (Strength)      → PropStrength (20)
//	2 = Xảo (Agility)       → PropAgility (21)
//	3 = Mệnh (Stamina/HP)   → PropMaxHP (1)
//	4 = Trí (Intelligence)  → PropIntelligence (22)
//	5 = Thần (Spirit)       → PropSpirit (23)
//
// The locked line of a bound piece (bindMainPropNum) is a percentage of its main line, as the item tip shows it.
// Each level 5 gem, the highest there is, also gives 1% max HP (Language.EQUIPTFUNCPANEL_S[39]).
// The tip does not say if the stars count in it, so it is taken from the line without stars.
package item

import (
	"context"
	"math"
	"strconv"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainmw "mcgame-server/internal/domain/magicweapon"

	"go.uber.org/zap"
)

const (
	gemItemType     = 503
	topGemLevel     = 5
	topGemHPPercent = 1
)

func (s *Service) AggregateEquipmentStats(ctx context.Context, charID int64) character.EquipmentStatBonuses {
	bonuses := character.NewEquipmentStatBonuses()

	if s == nil {
		return bonuses
	}

	if s.itemRepo != nil {
		equipment, err := s.GetEquipment(ctx, charID)
		if err != nil {
			s.logger.Warn("AggregateEquipmentStats: failed to get equipment",
				zap.Int64("character_id", charID),
				zap.Error(err))
		} else if len(equipment) > 0 {
			activeList := s.BuildEquipActiveList(ctx, charID)
			gems := character.NewEquipmentStatBonuses()
			for _, eq := range equipment {
				s.aggregateEquipBaseStats(eq, &bonuses)
				s.aggregateGemStats(eq, &gems)
				s.aggregateSublimationStats(eq, &bonuses)
				s.aggregateActiveSetStats(eq, activeList, &bonuses)
			}
			gems.WeakenGemResists()
			mergeEquipmentStatBonuses(&bonuses, gems)
			s.aggregateSetStats(equipment, &bonuses)
			aggregateSpiritStats(equipment, &bonuses)
			if provider, ok := s.charBonusProvider.(EquippedBonusProvider); ok {
				mergeEquipmentStatBonuses(&bonuses, provider.EquippedBonuses(ctx, charID, equipment))
			}
		}
	}

	if s.charBonusProvider != nil {
		extra := s.charBonusProvider.AggregateCharacterStatBonuses(ctx, charID)
		mergeEquipmentStatBonuses(&bonuses, extra)
	}

	for _, provider := range s.extraBonusProviders {
		if provider == nil {
			continue
		}
		extra := provider.AggregateCharacterStatBonuses(ctx, charID)
		mergeEquipmentStatBonuses(&bonuses, extra)
	}

	return bonuses
}

type EquippedBonusProvider interface {
	EquippedBonuses(ctx context.Context, charID int64, equipment []*domainitem.Item) character.EquipmentStatBonuses
}

func mergeEquipmentStatBonuses(dst *character.EquipmentStatBonuses, src character.EquipmentStatBonuses) {
	if dst == nil {
		return
	}
	for propType, value := range src.Flat {
		dst.AddFlat(propType, value)
	}
	for propType, value := range src.Percent {
		dst.AddPercent(propType, value)
	}
	for propType, value := range src.Float {
		dst.AddFloat(propType, value)
	}
	for rawPropID, value := range src.FinalAdds {
		dst.AddFinal(rawPropID, value)
	}
}

const starEpsilon = 1e-6

var equipStarMultipliers = [11]float64{1, 1.1, 1.21, 1.33, 1.46, 1.61, 1.77, 1.94, 2.14, 2.36, 2.6}

func equipStarMultiplier(starLevel int) float64 {
	if starLevel <= 0 {
		return 1
	}
	if starLevel >= len(equipStarMultipliers) {
		return equipStarMultipliers[len(equipStarMultipliers)-1]
	}
	return equipStarMultipliers[starLevel]
}

func StarredLine(eq *domainitem.Item, mainNumber int) int {
	return int(float64(mainNumber)*equipStarMultiplier(eq.StarLevel) + starEpsilon)
}

func LockedLineBonus(eq *domainitem.Item, mainNumber int, key string) int {
	if !eq.IsBound {
		return 0
	}
	return int(math.Round(float64(mainNumber) * float64(equipPropertyInt(eq.Properties, key)) / 100))
}

func (s *Service) aggregateEquipBaseStats(eq *domainitem.Item, bonuses *character.EquipmentStatBonuses) {
	tpl := s.GetEquipmentTemplate(eq.TemplateID)
	if domainmw.IsMWTemplate(tpl) {
		aggregateMagicWeaponStats(eq, tpl, bonuses)
		return
	}

	mainProp1 := equipPropertyInt(eq.Properties, "mainProp1")
	mainPropNum1 := equipPropertyInt(eq.Properties, "mainPropNum1")
	if mainProp1 <= 0 && tpl != nil {
		mainProp1 = int(tpl.MainProp1)
		mainPropNum1 = int(tpl.MainPropNum1)
	}
	addEquipmentPropBonus(bonuses, mainProp1, StarredLine(eq, mainPropNum1))

	addEquipmentPropBonus(bonuses, mainProp1, LockedLineBonus(eq, mainPropNum1, "bindMainPropNum1"))

	mainProp2 := equipPropertyInt(eq.Properties, "mainProp2")
	mainPropNum2 := equipPropertyInt(eq.Properties, "mainPropNum2")
	if mainProp2 <= 0 && tpl != nil {
		mainProp2 = int(tpl.MainProp2)
		mainPropNum2 = int(tpl.MainPropNum2)
	}
	addEquipmentPropBonus(bonuses, mainProp2, StarredLine(eq, mainPropNum2))

	addEquipmentPropBonus(bonuses, mainProp2, LockedLineBonus(eq, mainPropNum2, "bindMainPropNum2"))

	prop1 := equipPropertyInt(eq.Properties, "prop1")
	propNum1 := equipPropertyInt(eq.Properties, "propNum1")
	if prop1 <= 0 && tpl != nil {
		prop1 = int(tpl.Prop1)
		propNum1 = int(tpl.PropNum1)
	}
	addEquipmentPropBonus(bonuses, prop1, propNum1)

	prop2 := equipPropertyInt(eq.Properties, "prop2")
	propNum2 := equipPropertyInt(eq.Properties, "propNum2")
	if prop2 <= 0 && tpl != nil {
		prop2 = int(tpl.Prop2)
		propNum2 = int(tpl.PropNum2)
	}
	addEquipmentPropBonus(bonuses, prop2, propNum2)
}

func (s *Service) aggregateGemStats(eq *domainitem.Item, bonuses *character.EquipmentStatBonuses) {
	if eq.Properties == nil || s.gameDataRec == nil {
		return
	}
	for slot := 1; slot <= MaxHoles; slot++ {
		gemTplID := GetHoleGemTemplateID(eq.Properties, slot)
		if gemTplID <= 0 {
			continue
		}
		gemTpl := s.gameDataRec.GetItem(gemTplID)
		if gemTpl == nil {
			continue
		}
		if IsFeather(gemTpl) {
			addFeatherStats(bonuses, slot, gemTpl)
			continue
		}
		bonuses.AddGem(int(gemTpl.PropType), gemTpl.ProplNum)
		if int(gemTpl.Type) == gemItemType && int(gemTpl.ItemLevel) >= topGemLevel {
			bonuses.AddPercent(character.PropMaxHP, topGemHPPercent)
		}
	}
}

func (s *Service) aggregateActiveSetStats(eq *domainitem.Item, activeList map[string]interface{}, bonuses *character.EquipmentStatBonuses) {
	tpl := s.GetEquipmentTemplate(eq.TemplateID)

	sid := strconv.Itoa(eq.CalculateSID())
	active, _ := activeList[sid].(bool)
	if !active {
		return
	}

	activeProp := equipPropertyInt(eq.Properties, "activeProp")
	activePropNum := equipPropertyInt(eq.Properties, "activePropNum")
	if activeProp <= 0 && tpl != nil {
		activeProp = int(tpl.ActivePropType)
	}
	if activePropNum <= 0 && tpl != nil {
		activePropNum = int(tpl.ActivePropNum)
	}
	if activeProp <= 0 || activePropNum <= 0 {
		return
	}

	character.ApplyActivePropBonus(bonuses, activeProp, activePropNum)
}

func (s *Service) aggregateSetStats(equipment []*domainitem.Item, bonuses *character.EquipmentStatBonuses) {
	maker, stars := s.calculateMakerSetFromEquipment(equipment), starSetType(equipment)
	bonuses.Sets = &character.GearSets{MakerActive: maker.Active, QualityType: maker.QualityType, StarType: stars}

	hpPct, atkPct, mAtkPct := character.MakerSetBonuses(maker.QualityType)
	starHP, starAtk := character.StarSetBonuses(stars)
	for _, pct := range []struct{ prop, maker, stars int }{
		{character.PropMaxHP, hpPct, starHP},
		{character.PropAttack, atkPct, starAtk},
		{character.PropMagicAttack, mAtkPct, starAtk},
	} {
		bonuses.AddPercent(pct.prop, float64(pct.maker))
		bonuses.AddPercent(pct.prop, float64(pct.stars))
	}
}

func addEquipmentPropBonus(bonuses *character.EquipmentStatBonuses, rawProp, value int) {
	if bonuses == nil || rawProp <= 0 || value == 0 {
		return
	}

	statProp := character.EquipmentPropToStat(rawProp)
	if statProp == 0 {
		return
	}

	if character.EquipmentPropUsesPercent(rawProp) {
		bonuses.AddPercent(statProp, float64(value))
		return
	}

	if character.UsesFloatBonus(statProp) {
		bonuses.AddFloat(statProp, float64(value))
		return
	}

	bonuses.AddFlat(statProp, value)
}
