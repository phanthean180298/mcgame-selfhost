// Long buffs in battle: experience books and food multiply the experience of a won battle, and every
// finished battle, won or lost, takes one from the buffs that last a number of battles.
package combat

import (
	"context"
	"math"

	domainbuff "mcgame-server/internal/domain/buff"
	domcombat "mcgame-server/internal/domain/combat"
)

type LongBuffs interface {
	ExpRates(ctx context.Context, characterID int64) (character, pet float64)
	SpendBattle(ctx context.Context, characterID int64) []*domainbuff.Buff
}

func (s *Service) SetLongBuffs(buffs LongBuffs) {
	s.longBuffs = buffs
}

func (s *Service) buffedCharacterExp(ctx context.Context, characterID, exp int64) int64 {
	if s.longBuffs == nil || exp <= 0 {
		return exp
	}
	rate, _ := s.longBuffs.ExpRates(ctx, characterID)
	return int64(math.Round(float64(exp) * rate))
}

func (s *Service) buffedPetExp(ctx context.Context, ownerID, exp int64) int64 {
	if s.longBuffs == nil || exp <= 0 {
		return exp
	}
	_, rate := s.longBuffs.ExpRates(ctx, ownerID)
	return int64(math.Round(float64(exp) * rate))
}

func (s *Service) spendBattleBuffs(ctx context.Context, battle *domcombat.Battle, result *domcombat.BattleResult) {
	if s.longBuffs == nil {
		return
	}
	for _, p := range battle.Participants {
		if p == nil || p.EntityType != domcombat.ParticipantTypeCharacter || p.EntityID <= 0 {
			continue
		}
		changed := s.longBuffs.SpendBattle(ctx, p.EntityID)
		if len(changed) == 0 {
			continue
		}
		if result.SpentBuffs == nil {
			result.SpentBuffs = make(map[int64][]*domainbuff.Buff)
		}
		result.SpentBuffs[p.EntityID] = changed
	}
}

func (s *Service) spendPetFood(ctx context.Context, battle *domcombat.Battle) {
	if s.petService == nil {
		return
	}
	for _, p := range battle.Participants {
		if p != nil && p.EntityType == domcombat.ParticipantTypePet && p.OwnerID > 0 && p.EntityID > 0 {
			s.petService.SpendFoodBattle(ctx, p.EntityID)
		}
	}
}
