package pet

import "testing"

func TestPercentsOfGearAndSkillsAdd(t *testing.T) {
	for name, c := range map[string]struct {
		gear  int
		skill float64
		flat  float64
		want  int
	}{
		"both":                {20, 30, 0, 1500},
		"only the gear":       {20, 0, 0, 1200},
		"only the skills":     {0, 30, 0, 1300},
		"with a plain number": {20, 30, 100, 1650},
	} {
		t.Run(name, func(t *testing.T) {
			p := sizedPet("", 0, 1, 0)
			for _, prop := range scalableByGear {
				p.equipmentBonuses.AddPercent(prop, c.gear)
				p.skillBonuses.AddScaled(prop, c.skill)
				p.skillBonuses.AddDirect(prop, c.flat)
			}
			p.Property["finalSpeed"] = 1000
			p.applyEquipmentBonuses()
			p.applySkillBonuses()
			for _, key := range []string{"finalHp", "finalMp", "finalAttack", "finalMAttack", "finalDefence", "finalMDefence", "finalSpeed"} {
				if got := petCombatStatIntValue(p.Property, key); got != c.want {
					t.Errorf("%s: got %d, want %d", key, got, c.want)
				}
			}
			if got := p.OutsidePercents()[4]; got != float64(c.gear)+c.skill {
				t.Errorf("outside percent of attack: %v", got)
			}
		})
	}
}
