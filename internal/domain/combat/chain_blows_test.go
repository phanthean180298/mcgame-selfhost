// Checks how many blows a chain has and how strong they are: plain attacks of characters and pets, the growing skill,
// other skills and monsters.
package combat

import (
	"math"
	"testing"

	"mcgame-server/internal/domain/skill"
)

func TestBlowsOfAChain(t *testing.T) {
	plain := &skill.SkillTemplate{ID: 1001, SkillType: skill.SkillTypePhysical, Multiplier: 1}
	growing := &skill.SkillTemplate{ID: 6096, SkillType: skill.SkillTypePhysical, Multiplier: 0.8, ChainGrowth: 0.4}
	other := &skill.SkillTemplate{ID: 9, SkillType: skill.SkillTypePhysical, Multiplier: 1.5}
	cases := []struct {
		name   string
		kind   ParticipantType
		sk     *skill.SkillTemplate
		action ActionType
		chain  float64
		blows  int
		times  float64
	}{
		{"plain attack without chain", ParticipantTypeCharacter, plain, ActionTypeAttack, 0, 1, 1},
		{"plain attack of a character", ParticipantTypeCharacter, plain, ActionTypeAttack, 100, 11, 11},
		{"plain attack has no more than 11", ParticipantTypePet, plain, ActionTypeAttack, 130, 11, 11},
		{"plain attack of a monster", ParticipantTypeCreature, plain, ActionTypeAttack, 100, 2, 1.6},
		{"growing skill at 100", ParticipantTypeCharacter, growing, ActionTypeSkill, 100, 11, 30.8},
		{"growing skill at 120", ParticipantTypeCharacter, growing, ActionTypeSkill, 120, 12, 36},
		{"growing skill at 125", ParticipantTypeCharacter, growing, ActionTypeSkill, 125, 13, 41.6},
		{"another skill", ParticipantTypeCharacter, other, ActionTypeSkill, 100, 2, 2.4},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			tp, hero, foe := effectBattle(t)
			hero.EntityType, hero.Combo, hero.Hit, hero.Attack, hero.Critical = c.kind, c.chain, 100000, 1000000, 0
			foe.EntityType = ParticipantTypeCreature
			foe.MaxHP, foe.CurrentHP, foe.Defense, foe.Counter = 1<<40, 1<<40, 0, 0
			actions := tp.buildDamageActions(hero, foe, c.sk, c.action, c.sk.ID, 0, false, true, false)
			if got := blowsOf(actions, hero.ID, c.sk.ID); got != c.blows {
				t.Fatalf("%d blows, want %d", got, c.blows)
			}
			sum := 0
			for _, action := range actions {
				sum += action.Damage
			}
			single := CalculateDamage(hero, foe, &skill.SkillTemplate{SkillType: skill.SkillTypePhysical, Multiplier: 1}).Damage
			if got := float64(sum) / float64(single); math.Abs(got-c.times) > c.times*0.25 {
				t.Fatalf("%.2f times a plain attack, want about %.1f", got, c.times)
			}
		})
	}
}
