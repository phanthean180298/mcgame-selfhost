// Passive skills with target 1 (SKILL_TARGET_TYPE_SELF of the client) help the owner and the pet in battle.
// A skill of the owner reaches the battle pet here, a skill of the battle pet reaches the owner here.
package pet

import (
	"context"

	"mcgame-server/internal/application/statfeature"
	"mcgame-server/internal/domain/character"
	domainpet "mcgame-server/internal/domain/pet"

	"go.uber.org/zap"
)

const (
	passiveSkillType  = 11
	targetOwnerAndPet = 1
)

type OwnerPassiveProvider interface {
	PetPassivePercents(ctx context.Context, charID int64) map[int]float64
}

func (s *Service) SetOwnerPassiveProvider(provider OwnerPassiveProvider) {
	s.ownerPassives = provider
}

func (s *Service) ownerPassiveBonuses(ctx context.Context, charID int64) domainpet.SkillStatBonuses {
	bonuses := domainpet.NewSkillStatBonuses()
	if s.ownerPassives == nil {
		return bonuses
	}
	for prop, value := range s.ownerPassives.PetPassivePercents(ctx, charID) {
		applyPetBuffPropBonus(&bonuses, prop, value, true)
	}
	return bonuses
}

func (s *Service) AggregateCharacterStatBonuses(ctx context.Context, charID int64) character.EquipmentStatBonuses {
	bonuses := character.NewEquipmentStatBonuses()
	if s == nil || s.petRepo == nil || s.gameDataManager == nil {
		return bonuses
	}
	pets, err := s.petRepo.FindByCharacterID(ctx, charID)
	if err != nil {
		s.logger.Warn("Pet skills for the owner not read", zap.Int64("character_id", charID), zap.Error(err))
		return bonuses
	}
	for _, p := range pets {
		if p.ClientState() != int(domainpet.PetStateBattle) {
			continue
		}
		for slot := 1; slot <= domainpet.TotalPetSkillSlots; slot++ {
			skill := s.gameDataManager.GetSkill(p.ShownSkill(slot))
			if skill == nil || int(skill.Kind) != passiveSkillKind || int(skill.Type) != passiveSkillType || int(skill.TargetType) != targetOwnerAndPet {
				continue
			}
			statfeature.ApplyBuffTemplateBonus(&bonuses, s.gameDataManager.GetBuff(int(skill.BuffID)))
		}
	}
	return bonuses
}
