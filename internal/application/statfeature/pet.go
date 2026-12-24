// Open-sourced by BaoLT

// Pet stat feature aggregation applies a pet's own feature state to its stat sheet.
// Talents belong to the character and pet stones to the equipment, so they are added elsewhere.
package statfeature

import (
	"context"

	domainpet "mcgame-server/internal/domain/pet"
	domainfeature "mcgame-server/internal/domain/statfeature"

	"go.uber.org/zap"
)

func (s *Service) AggregatePetBonuses(ctx context.Context, petID int64) (domainpet.EquipmentStatBonuses, domainpet.SkillStatBonuses) {
	equipmentBonuses := domainpet.NewEquipmentStatBonuses()
	skillBonuses := domainpet.NewSkillStatBonuses()

	if s == nil || s.repo == nil || s.gameDataManager == nil {
		return equipmentBonuses, skillBonuses
	}

	featureStates, err := s.loadPetState(ctx, petID)
	if err != nil {
		if s.logger != nil {
			s.logger.Warn("Failed to aggregate pet stat feature bonuses",
				zap.Int64("pet_id", petID),
				zap.Error(err))
		}
		return equipmentBonuses, skillBonuses
	}

	s.applyPetSoulBonuses(&skillBonuses, featureStates[domainfeature.FeaturePetSoul])

	return equipmentBonuses, skillBonuses
}

func applyPetSkillBonus(bonuses *domainpet.SkillStatBonuses, propID int, rawValue float64) {
	if bonuses == nil || propID <= 0 || rawValue == 0 {
		return
	}

	switch propID {
	case 1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 25, 34:
		bonuses.AddDirect(propID, rawValue)
	default:
		bonuses.AddFeatureProp(propID, rawValue)
	}
}
