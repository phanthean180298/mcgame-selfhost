// A rolled soul stays inside the range the official page gives its kind, and every value of the range can come.
package item

import (
	"testing"

	"mcgame-server/internal/domain/character"
)

func TestRollSoulNumKeepsTheRangeOfItsKind(t *testing.T) {
	const rolls = 3000
	want := map[int][2]int{
		character.ActivePropAttack: {8, 14}, character.ActivePropMagicAttack: {8, 14},
		character.ActivePropCritical: {3, 6}, character.ActivePropDefy: {3, 6},
		character.ActivePropReduceHurt1: {8, 14}, character.ActivePropReduceHurt2: {8, 14},
		character.ActivePropReduceAll: {5, 8}, character.ActivePropHP: {10, 16},
	}
	for kind, limits := range want {
		seen := map[int]bool{}
		for range rolls {
			value := RollSoulNum(kind)
			if value < limits[0] || value > limits[1] {
				t.Fatalf("soul %d rolled %d, want %d to %d", kind, value, limits[0], limits[1])
			}
			seen[value] = true
		}
		if len(seen) != limits[1]-limits[0]+1 {
			t.Fatalf("soul %d gave only %d different values", kind, len(seen))
		}
	}
	if RollSoulNum(0) != 0 {
		t.Fatal("gear without a kind of soul must get no value")
	}
	for range rolls {
		if _, known := want[RollSoulType()]; !known {
			t.Fatal("rolled an unknown kind of soul")
		}
	}
}
