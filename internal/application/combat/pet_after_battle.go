// What a battle leaves on the pets that fought for the players: their life meter stays full (the owner, 25 December 2026) and
// they keep the health and mana they ended with, as the character does. So medicine taken in the battle
// counts, and wounds stay until they are healed. A fallen pet gets up with 1 point, because a stored 0
// means "never set" and would fill it up.
package combat

import (
	"context"

	domcombat "mcgame-server/internal/domain/combat"
	domainpet "mcgame-server/internal/domain/pet"

	"go.uber.org/zap"
)

func (s *Service) settlePets(ctx context.Context, battle *domcombat.Battle) {
	if s.petRepo == nil || battle == nil {
		return
	}

	for _, p := range battle.Participants {
		if p == nil || p.Side != domcombat.SidePlayer || p.EntityType != domcombat.ParticipantTypePet {
			continue
		}

		pet, err := s.petRepo.FindByID(ctx, p.EntityID)
		if err != nil || pet == nil {
			continue
		}

		pet.Life = domainpet.MaxLife
		if p.MaxHP > 0 {
			pet.CurrentHP = max(1, p.CurrentHP)
			pet.CurrentMP = max(1, p.CurrentMP)
		}

		if err := s.petRepo.Save(ctx, pet); err != nil {
			s.logger.Warn("Failed to save pet after battle",
				zap.Int64("pet_id", pet.ID),
				zap.Error(err))
		}
	}
}
