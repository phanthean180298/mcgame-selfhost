package combat

import (
	"fmt"
	"testing"
)

func TestAFightHoldsBothFullSides(t *testing.T) {
	battle := NewBattle(BattleTypePVE, 2)
	for place := range 20 {
		side := SideEnemy
		if place >= 10 {
			side = SidePlayer
		}
		if !battle.AddParticipant(NewParticipant(fmt.Sprintf("p%d", place), "one", side, place < 10)) {
			t.Fatalf("place %d was refused", place)
		}
	}
	if battle.AddParticipant(NewParticipant("p20", "one", SideEnemy, true)) {
		t.Fatal("a fight has 20 places only")
	}
}
