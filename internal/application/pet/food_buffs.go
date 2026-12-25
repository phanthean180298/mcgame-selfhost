// Food buffs of pets. Like the other bonuses of a fighting pet they only count for the pet the player has out, and
// different foods count together, as they do for the character. Time runs by the clock of the server, also while the
// pet rests or the player is away.
package pet

import (
	"context"
	"time"

	domainpet "mcgame-server/internal/domain/pet"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

func (s *Service) SetFoodBuffs(repo domainpet.FoodBuffRepository) {
	s.foodBuffs = repo
}

func (s *Service) FeedActivePet(ctx context.Context, charID int64, buffID int, length time.Duration, battles int, lockedFood bool) (*domainpet.Pet, error) {
	if _, ok := domainpet.FoodBuffStats(buffID); !ok || s.foodBuffs == nil {
		return nil, pkgerrors.ErrCannotUseItem
	}
	pet, err := s.GetActivePet(ctx, charID)
	if err != nil || pet == nil {
		return nil, err
	}
	if err := s.foodBuffs.StartFoodBuff(ctx, pet.ID, buffID, time.Now(), length, battles); err != nil {
		return nil, err
	}
	if pet.LockBySpending(lockedFood) {
		if err := s.petRepo.Save(ctx, pet); err != nil {
			return nil, err
		}
	}
	return s.enrichPetPreservingVitals(ctx, pet), nil
}

func (s *Service) SpendFoodBattle(ctx context.Context, petID int64) {
	if s.foodBuffs == nil {
		return
	}
	if err := s.foodBuffs.SpendFoodBattle(ctx, petID); err != nil {
		s.logger.Warn("pet food: battle not counted", zap.Int64("pet_id", petID), zap.Error(err))
	}
}

func (s *Service) foodBonuses(ctx context.Context, p *domainpet.Pet) domainpet.SkillStatBonuses {
	total := domainpet.NewSkillStatBonuses()
	if s.foodBuffs == nil || (p.ClientState() != int(domainpet.PetStateBattle) && !p.IsFollowing) {
		return total
	}
	active, err := s.foodBuffs.ListFoodBuffs(ctx, p.ID, time.Now())
	if err != nil {
		s.logger.Warn("pet food: buffs not read", zap.Int64("pet_id", p.ID), zap.Error(err))
		return total
	}
	for _, buff := range active {
		if bonuses, ok := domainpet.FoodBuffStats(buff.BuffID); ok {
			total = mergePetSkillBonuses(total, bonuses)
		}
	}
	return total
}
