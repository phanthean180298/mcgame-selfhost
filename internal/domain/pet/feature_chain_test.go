// Checks that the chain of a pet medal reaches the pet.
package pet

import "testing"

func TestChainOfAPetFeatureCounts(t *testing.T) {
	bonuses := NewSkillStatBonuses()
	bonuses.AddFeatureProp(12, 10)
	bonuses.AddPassiveSkillProp(12, 14)
	if got := bonuses.Direct[12]; got != 24 {
		t.Fatalf("chain = %v, want 24", got)
	}
}
