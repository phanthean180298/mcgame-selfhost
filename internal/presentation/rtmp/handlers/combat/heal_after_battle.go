// Free healing after a battle (the owner, 26 December 2026): health and mana are full again, for a
// fallen character too when its side won. Only a character that fell in a lost battle stays down,
// so that the choice between a Hình Nhân and the safe place remains; there it gets up with everything full.
package combat

import (
	"context"

	domainchar "mcgame-server/internal/domain/character"
	combatdomain "mcgame-server/internal/domain/combat"
)

func staysDown(p *combatdomain.Participant, winner combatdomain.Side) bool {
	return p.CurrentHP <= 0 && p.Side != winner
}

func (h *Handler) healAfterBattle(ctx context.Context, char *domainchar.Character, p *combatdomain.Participant, winner combatdomain.Side) {
	if staysDown(p, winner) {
		char.CurrentHP, char.CurrentMP = 0, p.CurrentMP
		return
	}
	char.CurrentHP, char.CurrentMP = char.MaxHP, char.MaxMP
	if h.itemService != nil {
		char.CurrentHP, char.CurrentMP = h.itemService.EffectiveMax(ctx, char)
	}
}
