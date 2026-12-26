// What a battle leaves on the pets that fought for the players: their life meter stays full (the owner, 25 December 2026)
// and health and mana are full again, free of charge, however the battle ended (the owner, 26 December 2026).
// The larger maximum is stored: a level gained in the battle raises it, and every reading cuts it to the real one.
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
			pet.CurrentHP = max(pet.MaxHP, p.MaxHP)
			pet.CurrentMP = max(pet.MaxMP, p.MaxMP)
		}

		if err := s.petRepo.Save(ctx, pet); err != nil {
			s.logger.Warn("Failed to save pet after battle",
				zap.Int64("pet_id", pet.ID),
				zap.Error(err))
		}
	}
}
