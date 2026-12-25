// Vigor is spent apart from the battle SP and never goes below zero.
package character

import (
	"testing"

	"github.com/google/uuid"
)

func TestSpendVigor(t *testing.T) {
	char := NewCharacter(uuid.New(), "a", 1, 1)
	sp := char.CurrentSP
	for i := range 4 {
		if !char.SpendVigor(25) {
			t.Fatalf("spend %d refused at %d", i, char.Vigor)
		}
	}
	if char.SpendVigor(1) || char.Vigor != 0 {
		t.Fatalf("spent more than there was: %d", char.Vigor)
	}
	if char.CurrentSP != sp {
		t.Fatalf("battle SP changed from %d to %d", sp, char.CurrentSP)
	}
}
