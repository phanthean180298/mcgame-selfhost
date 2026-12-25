package pet

import "testing"

func sizedPet(codeName string, level int, growth, added float64) *Pet {
	bonuses := NewSkillStatBonuses()
	bonuses.AddTextPassive(codeName, level)
	return &Pet{
		GrowRate: growth, GrowRateAdd: added, MaxHP: 1000, MaxMP: 1000,
		Property: map[string]interface{}{
			"finalAttack": 1000, "finalMAttack": 1000, "finalDefence": 1000, "finalMDefence": 1000,
			"finalHit": 100, "finalDodge": 100, "finalSpeed": 100, spiritStatKey: 400,
		},
		skillBonuses: bonuses,
	}
}

func TestGrowthPassivesFollowTheQualityFactor(t *testing.T) {
	cases := []struct {
		code  string
		level int
		want  map[string]float64
	}{
		{balancedCode, 1, map[string]float64{"finalHp": 1900, "finalMp": 1600, "finalDefence": 1360, "finalMDefence": 1360, "finalAttack": 1000}},
		{condensedCode, 3, map[string]float64{"finalHp": 1580, "finalCounter": 4.4, "finalReduceHurt1": 3, "finalReduceHurt2": 3}},
		{stormCode, 2, map[string]float64{"finalSpeed": 240, "finalHit": 103, "finalDodge": 103, "finalCombo": 1.8}},
		{hotBloodedCode, 3, map[string]float64{"finalMp": 2020, "finalAttack": 1580, "finalMAttack": 1580, "finalCritical": 2.5}},
	}
	for _, c := range cases {
		p := sizedPet(c.code, c.level, 1.5, 0.5)
		p.applySkillBonuses()
		for key, want := range c.want {
			if got := petStatNumberValue(p.Property[key]); got != want {
				t.Errorf("%s level %d %s: got %v, want %v", c.code, c.level, key, got, want)
			}
		}
	}
}

func TestSpiritKeyRaisesMagicAttackByEnergy(t *testing.T) {
	for level, want := range map[int]float64{1: 1200, 2: 1400, 3: 1600} {
		p := sizedPet(spiritKeyCode, level, 2, 0)
		p.applySkillBonuses()
		if got := petStatNumberValue(p.Property["finalMAttack"]); got != want {
			t.Errorf("level %d: got %v, want %v", level, got, want)
		}
		if petStatNumberValue(p.Property["finalAttack"]) != 1000 {
			t.Error("physical attack must stay")
		}
	}
}

func TestSizingKeepsTheStoredBonuses(t *testing.T) {
	p := sizedPet(balancedCode, 1, 2, 0)
	p.applySkillBonuses()
	if len(p.skillBonuses.Direct) != 0 || p.skillBonuses.Growth[propHP] != 450 {
		t.Fatalf("got %+v", p.skillBonuses)
	}
}
