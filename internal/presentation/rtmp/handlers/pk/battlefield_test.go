// Checks that every event map keeps its own rule about who may be attacked, and that both ends of a fight are told.
package pk

import (
	"testing"

	combatdomain "mcgame-server/internal/domain/combat"
)

type falseField struct {
	allowed bool
	loser   int64
}

func (f *falseField) MayAttack(int64, int64) bool { return f.allowed }
func (f *falseField) Beaten(_, loser int64)       { f.loser = loser }

func TestEveryBattlefieldHasItsOwnRule(t *testing.T) {
	open, shut := &falseField{allowed: true}, &falseField{}
	h := &Handler{}
	h.SetBattlefield(78, open, "one")
	h.SetBattlefield(101, shut, "two")
	for mapID, want := range map[int]bool{78: false, 101: true, 1: false} {
		if _, refused := h.battlefieldRefusal(mapID, 1, 2); refused != want {
			t.Errorf("map %d: refused %v", mapID, refused)
		}
	}
	for winner, loser := range map[combatdomain.Side]int64{combatdomain.SidePlayer: 2, combatdomain.SideEnemy: 1} {
		battle := combatdomain.NewBattle(combatdomain.BattleTypePVP, 101)
		h.countBattlefield(battle, 101, 1, 2)
		battle.OnEnded(winner)
		if shut.loser != loser || open.loser != 0 {
			t.Errorf("side %d won: loser %d", winner, shut.loser)
		}
	}
}
