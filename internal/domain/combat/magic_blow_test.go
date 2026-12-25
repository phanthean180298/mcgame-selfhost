package combat

import (
	"testing"

	"mcgame-server/internal/domain/skill"
)

func TestMagicCannotBeDodged(t *testing.T) {
	attacker := &Participant{Level: 50, Attack: 100, MagicAttack: 100}
	defender := &Participant{Level: 50, Dodge: 1000}
	misses := map[skill.SkillType]int{}
	for range 300 {
		for _, kind := range []skill.SkillType{skill.SkillTypePhysical, skill.SkillTypeMagic} {
			if CalculateDamage(attacker, defender, &skill.SkillTemplate{SkillType: kind, Multiplier: 1}).IsMiss {
				misses[kind]++
			}
		}
	}
	if misses[skill.SkillTypeMagic] != 0 || misses[skill.SkillTypePhysical] == 0 {
		t.Fatalf("misses %v", misses)
	}
}

func TestMagicChainsOnlyWhenItsTextSaysSo(t *testing.T) {
	for name, test := range map[string]struct {
		sk   skill.SkillTemplate
		want bool
	}{
		"a blow":            {skill.SkillTemplate{SkillType: skill.SkillTypePhysical}, true},
		"magic":             {skill.SkillTemplate{SkillType: skill.SkillTypeMagic, Description: "Gây ra 200% sát thương ma pháp"}, false},
		"magic that chains": {skill.SkillTemplate{SkillType: skill.SkillTypeMagic, Description: "Gây ra 200% sát thương ma pháp, có khả năng liên kích"}, true},
	} {
		if got := chains(&test.sk); got != test.want {
			t.Errorf("%s: chains %v", name, got)
		}
	}
}
