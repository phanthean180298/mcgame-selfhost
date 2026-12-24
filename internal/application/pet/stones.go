// Open-sourced by BaoLT

// Turns the stones in worn pet equipment into bonuses. Every stone adds its own
// property. A passive stone skill adds the values of its buff. An active stone skill
// swaps a skill the pet knows for the stronger one named by its ex_stone_sid. The pet
// runes on the spirit vessels come from their own provider.
package pet

import (
	"context"

	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata/models"
)

var scalableStoneProps = map[int]bool{1: true, 2: true, 4: true, 5: true, 6: true, 7: true, 8: true, 9: true, 11: true}

func (s *Service) petStoneEffects(stones []domainitem.PetStone) (domainpet.SkillStatBonuses, map[int]int) {
	bonuses := domainpet.NewSkillStatBonuses()
	skills := map[int]int{}
	for _, stone := range stones {
		if tpl := s.gameDataManager.GetPetStone(stone.StoneID); tpl != nil {
			bonuses.AddFeatureProp(int(tpl.PropType), tpl.PropNum)
		}
		skill := s.gameDataManager.GetSkill(stone.SkillID)
		if skill == nil {
			continue
		}
		if stronger := int(skill.ExStoneSid); stronger > 0 {
			skills[stone.SkillID] = stronger
			continue
		}
		addStonePassive(&bonuses, s.gameDataManager.GetBuff(int(skill.BuffID)))
	}
	return bonuses, skills
}

func addStonePassive(bonuses *domainpet.SkillStatBonuses, buff *models.BuffTemplate) {
	if buff == nil {
		return
	}
	for _, prop := range [][2]float64{{buff.Prop1, buff.PropNum1}, {buff.Prop2, buff.PropNum2}, {buff.Prop3, buff.PropNum3}} {
		propID := int(prop[0])
		if int(buff.PercentFlag) == 1 && scalableStoneProps[propID] {
			bonuses.AddScaled(propID, prop[1])
			continue
		}
		bonuses.AddFeatureProp(propID, prop[1])
	}
}

type RuneBonusProvider interface {
	PetRuneBonuses(ctx context.Context, charID int64) domainpet.SkillStatBonuses
}

func (s *Service) SetRuneBonusProvider(provider RuneBonusProvider) {
	s.runeBonusProvider = provider
}
