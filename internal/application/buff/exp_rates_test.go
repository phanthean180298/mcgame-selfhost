// The rule of Phan for experience buffs that run together: 1.5, 3 and 2 add up, 5 multiplies the sum, and the foods
// of 4 times count only when they are higher than the rest.
package buff

import (
	"context"
	"testing"
	"time"
)

func TestExperienceBuffsTogether(t *testing.T) {
	for _, step := range []struct {
		name           string
		buffIDs        []int
		character, pet float64
	}{
		{"none", nil, 1, 1},
		{"1.5", []int{ExpHalfMore}, 1.5, 1.5},
		{"3", []int{ExpTriple}, 3, 3},
		{"2", []int{ExpDouble, PetExpDouble}, 2, 2},
		{"5", []int{ExpFivefold}, 5, 5},
		{"1.5 and 3", []int{ExpHalfMore, ExpTriple}, 4.5, 4.5},
		{"1.5, 3 and 2", []int{ExpHalfMore, ExpTriple, ExpDouble, PetExpDouble}, 6.5, 6.5},
		{"2 and 5", []int{ExpDouble, PetExpDouble, ExpFivefold}, 10, 10},
		{"all four", []int{ExpFivefold, ExpHalfMore, ExpTriple, ExpDouble, PetExpDouble}, 32.5, 32.5},
		{"pet book", []int{PetExpTriple, ExpHalfMore}, 1.5, 4.5},
		{"both books of 3", []int{PetExpTriple, ExpTriple}, 3, 3},
		{"food of 4 with 3", []int{ExpFourfold, ExpTriple}, 4, 4},
		{"food of 4 with 5", []int{ExpMooncake, ExpFivefold}, 5, 5},
	} {
		s, _ := foodService(t, 100, step.buffIDs...)
		for _, id := range step.buffIDs {
			startBuff(t, s, timed(id, time.Hour))
		}
		if character, pet := s.ExpRates(context.Background(), 1); character != step.character || pet != step.pet {
			t.Errorf("%s: rates = %v, %v, want %v, %v", step.name, character, pet, step.character, step.pet)
		}
	}
}
