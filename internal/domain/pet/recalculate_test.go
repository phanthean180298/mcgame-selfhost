// Open-sourced by BaoLT

package pet

import "testing"

func TestRecalculatingTwiceAddsAFeatureOnce(t *testing.T) {
	p := &Pet{Level: 10, Property: map[string]interface{}{}}
	bonuses := SkillStatBonuses{}
	bonuses.AddNamed("finalResiDebuff", 5)
	bonuses.AddNamed("finalDebuffSuccRate", 3)
	p.SetSkillBonuses(bonuses)
	p.RecalculateStats()
	p.RecalculateStats()
	if got := p.GetCombatStats(); got["debuffResist"] != 5 || got["debuffHit"] != 3 {
		t.Fatalf("resist = %d, hit = %d, want 5 and 3", got["debuffResist"], got["debuffHit"])
	}
}
