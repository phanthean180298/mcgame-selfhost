// Closes the battle for those who fled from a group that fights on. Each of them gets a battle of their own that is
// already lost, so that everything that follows a battle (life, pet, buffs, the closing call of the client) works as usual.
package combat

import (
	"context"

	"mcgame-server/internal/domain/combat"
)

func (s *Service) CloseForDeparted(ctx context.Context, battle *combat.Battle) []*combat.Battle {
	closed := []*combat.Battle{}
	for _, gone := range battle.TakeDeparted() {
		own := combat.NewBattle(combat.BattleTypePVE, battle.MapID)
		own.ChannelID, own.PlayerFled = battle.ChannelID, true
		own.AddParticipant(gone.Character)
		for _, pet := range gone.Pets {
			own.AddParticipant(pet)
		}
		own.Start()
		own.CurrentRound = battle.CurrentRound
		s.EndBattle(ctx, own, combat.SideEnemy)
		closed = append(closed, own)
	}
	return closed
}
