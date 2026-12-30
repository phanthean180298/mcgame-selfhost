// How much a healing skill gives. The base is a fifth of the healer's MP limit, 4 for each stamina of the one who is healed,
// 13 for each energy of the healer, and the healer's magic attack times (level - 50) / 300; the skill gives its percent of
// that. Critical healing rolls the healer's critical chance without any resistance and gives 1.5 times as much, extra critical
// damage added to that number. Reference folder of Phan (Heal_1 to Heal_3), approved on 30 December 2026; its worked examples
// are in healing_test.go. Below level 50 the last part counts as nothing. A fixed amount in the text of a skill is added as it was.
// An awakened healing skill (its text says that who has lost more HP gets more) gives 1.2 times as much, and up to 0.3 more the
// lower the target stands under 60% of its HP.
// The awakened Cường Dũ heals each round by the same base, taken when it is laid, and looks at the wounds of each round; it never
// is critical, the folder says nothing of that. Approved by Phan on 30 December 2026.
// Monsters keep the older self-made amount: the folder speaks of players and pets, and Phan wants the boss skills left alone.
package combat

import "mcgame-server/internal/domain/skill"

const (
	healPerMP       = 5.0
	healPerStamina  = 4.0
	healPerEnergy   = 13.0
	healMagicLevel  = 50
	healMagicScale  = 300.0
	criticalHealing = 1.5
	awakenedHealing = 1.2
	woundedBelow    = 0.6
)

func healingBase(healer, target *Participant) float64 {
	return float64(healer.MaxMP)/healPerMP + float64(target.Stamina)*healPerStamina + float64(healer.Energy)*healPerEnergy +
		float64(healer.MagicAttack)*float64(max(0, healer.Level-healMagicLevel))/healMagicScale
}

func healingOf(healer, target *Participant) float64 {
	if healer.EntityType == ParticipantTypeCreature {
		return float64(healer.MagicAttack)
	}
	return healingBase(healer, target)
}

func (p *Participant) woundedMore() float64 {
	return awakenedHealing + (woundedBelow-min(woundedBelow, p.lifeShare()/fullChance))/2
}

func (tp *TurnProcessor) healingPower(healer, target *Participant, rule *SkillRule) (amount int, critical bool) {
	if rule.HealPower <= 0 && rule.Flat <= 0 {
		return 0, false
	}
	template := &skill.SkillTemplate{SkillType: skill.SkillTypeHeal, BaseDamage: rule.Flat, Multiplier: rule.HealPower / fullChance}
	if rule.HealPower <= 0 || healer.EntityType == ParticipantTypeCreature {
		return CalculateHealing(healer, template), false
	}
	power := healingBase(healer, target) * template.Multiplier
	if rule.HealWounds {
		power *= target.woundedMore()
	}
	if tp.lucky(float64(healer.Critical)) {
		critical = true
		power *= criticalHealing + float64(criticalDamageBonus(healer.CriticalDmg))/fullChance
	}
	return int(power) + rule.Flat, critical
}
