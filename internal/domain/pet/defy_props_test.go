// Property 14 of the client is penetration, 59 the final cut of physical damage. 41 and 42 are life and mana steal,
// which have no line in the pet panel and must not end up in the damage cut.
package pet

import "testing"

func TestPenetrationAndDamageCutStayApart(t *testing.T) {
	bonuses := NewSkillStatBonuses()
	bonuses.AddDirect(14, 2.5)
	bonuses.AddFeatureProp(59, 4)
	bonuses.AddFeatureProp(41, 50)
	bonuses.AddFeatureProp(42, 50)
	gear := NewEquipmentStatBonuses()
	gear.AddFlat(14, 3)
	p := &Pet{Level: 1, Property: map[string]interface{}{}}
	p.SetSkillBonuses(bonuses)
	p.SetEquipmentBonuses(gear)

	p.RecalculateStats()

	if got := petStatNumberValue(p.Property["finalDefy"]); got != 5.5 {
		t.Errorf("finalDefy = %v, want 5.5", got)
	}
	if got := petStatNumberValue(p.Property["finalPraDef"]); got != 4 {
		t.Errorf("finalPraDef = %v, want 4", got)
	}
	if got := petStatNumberValue(p.Property["finalPraMagDef"]); got != 0 {
		t.Errorf("finalPraMagDef = %v, want 0", got)
	}
}
