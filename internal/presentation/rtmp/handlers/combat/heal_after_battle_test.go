// Who is healed after a battle, and who still has to get up.
package combat

import (
	"context"
	"testing"

	domainchar "mcgame-server/internal/domain/character"
	combatdomain "mcgame-server/internal/domain/combat"
)

func TestHealAfterBattle(t *testing.T) {
	cases := map[string]struct {
		left           int
		winner         combatdomain.Side
		wantHP, wantMP int
	}{
		"won with wounds":    {left: 7, winner: combatdomain.SidePlayer, wantHP: 100, wantMP: 50},
		"won but fallen":     {left: 0, winner: combatdomain.SidePlayer, wantHP: 100, wantMP: 50},
		"fled":               {left: 7, winner: combatdomain.SideEnemy, wantHP: 100, wantMP: 50},
		"lost and has to go": {left: 0, winner: combatdomain.SideEnemy, wantHP: 0, wantMP: 3},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			char := &domainchar.Character{MaxHP: 100, MaxMP: 50, CurrentHP: 60, CurrentMP: 20}
			fought := &combatdomain.Participant{Side: combatdomain.SidePlayer, CurrentHP: tc.left, CurrentMP: 3}
			(&Handler{}).healAfterBattle(context.Background(), char, fought, tc.winner)
			if char.CurrentHP != tc.wantHP || char.CurrentMP != tc.wantMP {
				t.Fatalf("%d hp, %d mp", char.CurrentHP, char.CurrentMP)
			}
		})
	}
}
