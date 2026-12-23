// The paying half of "Phần thưởng Hồi phục": claim yesterday's count once, charge, then give experience.
package quest

import (
	"context"
	"time"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/item"

	"go.uber.org/zap"
)

type findBackClaim struct {
	day            time.Time
	kind           string
	from           int
	to             int
	pay            int
	silver         int64
	gold           int64
	exp            int64
	forPlayer      bool
	forPet         bool
	bannerTemplate int
}

func (s *Service) petMayFindBack(ctx context.Context, char *character.Character) bool {
	if s.petService == nil {
		return false
	}
	pet, err := s.petService.GetActivePet(ctx, char.ID)
	return err == nil && pet != nil && pet.Level < char.Level+petLevelLead
}

func (s *Service) payFindBack(ctx context.Context, char *character.Character, claim findBackClaim) (*FindBackResult, error) {
	silver, gold, exp := claim.silver, int64(0), claim.exp
	switch claim.pay {
	case findBackPaySilver:
		exp = int64(float64(claim.exp) * findBackSilverShare)
	case findBackPayGold:
		silver, gold = 0, claim.gold
	default:
		return nil, ErrFindBackMoney
	}
	if char.Money < silver || char.Gold < gold {
		return nil, ErrFindBackMoney
	}
	moved, err := s.dailyCounts.Move(ctx, char.ID, claim.day, claim.kind, claim.from, claim.to)
	if err != nil {
		return nil, err
	}
	if !moved {
		return nil, ErrFindBackNothing
	}
	var banner *item.Item
	if claim.bannerTemplate > 0 {
		used, err := s.itemService.ConsumeItemByTemplateID(ctx, char.ID, claim.bannerTemplate)
		if err != nil || used == nil {
			s.undoFindBack(ctx, char.ID, claim)
			return nil, ErrFindBackBanner
		}
		banner = used
	}
	result := &FindBackResult{Banner: banner, Char: char, Exp: exp, OldLevel: char.Level}
	char.Money -= silver
	char.Gold -= gold
	if claim.forPlayer && exp > 0 {
		result.PlayerExp = exp
		result.LevelUp = char.GainExperience(exp)
	}
	if err := s.charRepo.Update(ctx, char); err != nil {
		return nil, err
	}
	if claim.forPet && exp > 0 && s.petService != nil {
		s.givePetFindBack(ctx, char.ID, exp, result)
	}
	return result, nil
}

func (s *Service) undoFindBack(ctx context.Context, charID int64, claim findBackClaim) {
	if _, err := s.dailyCounts.Move(ctx, charID, claim.day, claim.kind, claim.to, claim.from); err != nil {
		s.logger.Error("Failed to undo a find back claim", zap.Int64("character_id", charID), zap.String("kind", claim.kind), zap.Error(err))
	}
}

func (s *Service) givePetFindBack(ctx context.Context, charID, exp int64, result *FindBackResult) {
	pet, err := s.petService.GetActivePet(ctx, charID)
	if err != nil || pet == nil {
		return
	}
	updated, leveledUp, err := s.petService.GainExperience(ctx, charID, pet.ID, exp)
	if err != nil {
		s.logger.Warn("Failed to give find back experience to the pet", zap.Int64("character_id", charID), zap.Error(err))
		return
	}
	result.PetChanged, result.PetLevelUp = updated != nil, leveledUp
}
