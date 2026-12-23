// Open-sourced by BaoLT

// Medal bonuses. The panel shows prop_val / 100 for every worn medal and for the woken
// engraving, with a percent sign when preflag is 1. Places 1001-1005 and the pet
// engraving help the battle pet, 2001-2005 and the other engraving help the character.
package statfeature

import (
	"context"
	"math"
	"strconv"

	domainchar "mcgame-server/internal/domain/character"
	domainpet "mcgame-server/internal/domain/pet"
	domainfeature "mcgame-server/internal/domain/statfeature"
	"mcgame-server/internal/gamedata/models"
)

const (
	medalPlaces     = 5
	petMedalFirst   = 1001
	charMedalFirst  = 2001
	medalValueScale = 100
)

func (s *Service) wornMedals(state map[string]interface{}, first int, engraving string) []*models.MedalTemplate {
	if len(state) == 0 || s.gameDataManager == nil {
		return nil
	}
	bag := stateValueAsMap(state, "bag")
	medals := make([]*models.MedalTemplate, 0, medalPlaces+1)
	add := func(raw interface{}) {
		if id, ok := intValue(raw); ok {
			if template := s.gameDataManager.GetMedal(id); template != nil {
				medals = append(medals, template)
			}
		}
	}
	for sid := first; sid < first+medalPlaces; sid++ {
		add(stateValueAsMap(bag, strconv.Itoa(sid))["t"])
	}
	add(stateValueAsMap(state, engraving)["t"])
	return medals
}

func addShownProp(bonuses *domainchar.EquipmentStatBonuses, prop int, value float64) {
	statProp := domainchar.NormalizeCharacterPropType(prop)
	switch {
	case statProp == 0:
	case domainchar.UsesFloatBonus(statProp):
		bonuses.AddFloat(statProp, value)
	default:
		bonuses.AddFlat(statProp, int(math.Round(value)))
	}
}

func (s *Service) applyMedalBonus(bonuses *domainchar.EquipmentStatBonuses, state map[string]interface{}) {
	if bonuses == nil {
		return
	}
	for _, medal := range s.wornMedals(state, charMedalFirst, "charBuff") {
		prop, value := int(medal.PropType), medal.PropVal/medalValueScale
		statProp := domainchar.NormalizeCharacterPropType(prop)
		if int(medal.Preflag) == 1 && domainchar.IsPercentScalableProp(statProp) {
			bonuses.AddPercent(statProp, int(math.Round(value)))
			continue
		}
		addShownProp(bonuses, prop, value)
	}
}

func (s *Service) MedalBonuses(ctx context.Context, charID int64) domainpet.SkillStatBonuses {
	bonuses := domainpet.NewSkillStatBonuses()
	if s == nil || s.gameDataManager == nil {
		return bonuses
	}
	state, err := s.growthState(ctx, charID, domainfeature.FeatureMedal)
	if err != nil {
		return bonuses
	}
	for _, medal := range s.wornMedals(state, petMedalFirst, "petBuff") {
		prop, value := int(medal.PropType), medal.PropVal/medalValueScale
		if int(medal.Preflag) == 1 && wholePetProps[prop] {
			bonuses.AddScaled(prop, value)
			continue
		}
		bonuses.AddFeatureProp(prop, value)
	}
	return bonuses
}
