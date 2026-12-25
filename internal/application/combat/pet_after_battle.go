// What a battle leaves on the pets that fought for the players: a bit of their life meter is gone, and
// they keep the health and mana they ended with, as the character does. So medicine taken in the battle
// counts, and wounds stay until they are healed. A fallen pet gets up with 1 point, because a stored 0
// means "never set" and would fill it up.
package combat

import (
	"context"

	domcombat "mcgame-server/internal/domain/combat"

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

		pet.Life = max(0, pet.Life-petBattleLifeDrain)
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
