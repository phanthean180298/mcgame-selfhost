package combat

import (
	"math"
	"testing"
)

func TestHealingBaseFollowsTheWorkedExamples(t *testing.T) {
	for _, c := range []struct {
		mana, energy, stamina, magic, level int
		want                                float64
	}{
		{26393, 1796, 140, 56306, 120, 42324.67}, {11256, 1168, 56, 9999, 50, 17659.2}, {18480, 1668, 111, 23407, 105, 30115.28},
		{47434, 2754, 1480, 193942, 150, 115856.1}, {34027, 2279, 1355, 65743, 125, 58288.15}, {9128, 696, 253, 18161, 100, 14912.43},
	} {
		healer := &Participant{MaxMP: c.mana, Energy: c.energy, MagicAttack: c.magic, Level: c.level}
		if got := healingBase(healer, &Participant{Stamina: c.stamina}); math.Abs(got-c.want) > 0.05 {
			t.Errorf("base = %.2f, want %.2f", got, c.want)
		}
	}
	if got := healingBase(&Participant{MaxMP: 500, MagicAttack: 9000, Level: 10}, &Participant{}); got != 100 {
		t.Errorf("below level 50 the magic part should be nothing: %v", got)
	}
}

func TestHealingPower(t *testing.T) {
	tp, healer, target := skillBattle(nil)
	healer.MaxMP, healer.Energy, healer.MagicAttack, healer.Level = 5000, 0, 0, 50
	healer.EntityType, healer.CriticalDmg, target.Stamina = ParticipantTypeCharacter, BaseCriticalDamage, 0
	target.MaxHP = 1000
	for name, c := range map[string]struct {
		rule           SkillRule
		critical, life int
		want           int
	}{
		"four times the base":         {SkillRule{HealPower: 400}, 0, 1000, 4000},
		"a fixed amount is added":     {SkillRule{HealPower: 100, Flat: 50}, 0, 1000, 1050},
		"critical":                    {SkillRule{HealPower: 400}, 100, 1000, 6000},
		"awakened on a healthy one":   {SkillRule{HealPower: 100, HealWounds: true}, 0, 600, 1200},
		"awakened on a badly wounded": {SkillRule{HealPower: 100, HealWounds: true}, 0, 200, 1400},
	} {
		healer.Critical, target.CurrentHP = c.critical, c.life
		if got, critical := tp.healingPower(healer, target, &c.rule); got != c.want || critical != (c.critical > 0) {
			t.Errorf("%s: %d (critical %v), want %d", name, got, critical, c.want)
		}
	}
	healer.CriticalDmg, healer.Critical = BaseCriticalDamage+20, 100
	if got, _ := tp.healingPower(healer, target, &SkillRule{HealPower: 100}); got != 1700 {
		t.Errorf("extra critical damage: %d, want 1700", got)
	}
	healer.EntityType, healer.MagicAttack = ParticipantTypeCreature, 1000
	if got, critical := tp.healingPower(healer, target, &SkillRule{HealPower: 100}); critical || got < 900 || got > 1100 {
		t.Errorf("a monster keeps its amount: %d, critical %v", got, critical)
	}
}

func TestHealingEachRoundUsesTheSameBase(t *testing.T) {
	tp, healer, target := skillBattle(nil)
	healer.EntityType, healer.MaxMP, healer.Energy, healer.MagicAttack, healer.Level = ParticipantTypeCharacter, 5000, 0, 900, 50
	target.Stamina, target.MaxHP, target.CurrentHP = 0, 10000, 2000
	tp.holdBuff(healer, target, &BuffRule{ID: 30201, Good: true, Rounds: 3, Effects: []RoundBuff{{Effect: EffectRegenHealing, Percent: 60}}})
	tp.regenerate(target)
	if target.CurrentHP != 2840 {
		t.Fatalf("HP %d, want 2000 + 1000 x 60%% x 1.4", target.CurrentHP)
	}
}
