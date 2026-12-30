package combat

import (
	"testing"

	"mcgame-server/internal/domain/skill"
)

func TestLevelOfTheAttackerAloneRaisesNoDamage(t *testing.T) {
	const blow, spread = 100000, 0.1
	for _, kind := range []skill.SkillType{skill.SkillTypePhysical, skill.SkillTypeMagic} {
		for _, level := range []int{1, 50, 120, 160} {
			attacker := &Participant{Level: level, Attack: blow, MagicAttack: blow, Hit: 100}
			defender := &Participant{Level: level, MaxHP: blow, CurrentHP: blow}
			for range 200 {
				got := CalculateDamage(attacker, defender, &skill.SkillTemplate{SkillType: kind, Multiplier: 1}).Damage
				if float64(got) < blow*(1-spread)-1 || float64(got) > blow*(1+spread)+1 {
					t.Fatalf("level %d, kind %v: %d damage, want about %d", level, kind, got, blow)
				}
			}
		}
	}
}
