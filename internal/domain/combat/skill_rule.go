// What a skill does besides one plain hit, as its text in the original data tells it.
// Rates are factors of the attack, the other sizes are percent. TargetMaxHP and TargetHP
// are cut from the target without looking at its defence; against a boss they never take
// more than the same share of the caster's own HP. LifeCap is the most a blow takes, in percent of the target's HP.
// CostHP, ShareHP and TargetCostHP are shares of the HP the payer has now, for players, pets and monsters alike (word of Phan,
// 30 December 2026); CostMP and ShareMP are shares of the maximum MP. NeedHP stays a share of the maximum HP.
// ShareHP and ShareMP are the cost that only the table gives. Creatures do not
// pay it: at 5 to 90 percent a cast they would soon have no skill left, and the filmed fights show no such end.
// NeedHP is the share of HP a player or pet must still have to cast, also where the text names the cost.
// FixedHP and FixedMP are plain amounts, given after no other reckoning. LifeToMana and ManaToLife turn a
// share of what the target has now into the other, never the last point of HP.
// RepeatOdds is the chance that the skill is cast once more on the same target for free.
// HitOdds is the chance that the blow comes at all; MissHealMP is what the target gains when it does not. LifeElse takes
// the place of TargetMaxHP when LifeOdds fail. LowLife holds other rates for a caster with little HP, the lowest last.
// OverkillShare: a blow that would kill takes only this share of the HP left. Aim and Pierce change accuracy and the
// chance to ignore defence for this blow. ManaNow and ManaOwn are shares of the MP that target and caster have now,
// LifeBlow makes the blow as strong as this share of the HP the caster had before it paid for the skill, in place of its attack, before the defence.
// OwnLifeBlow adds this share of the caster's own maximum HP to the blow, also before the defence.
// SelfStunState is the state row whose icon stands over the caster while SelfStun holds it.
// ManaLeft what the target keeps. CleanseTwo is the chance to take two states away. TargetCostHP is paid by the target.
package combat

type SkillRule struct {
	MinRate float64
	MaxRate float64

	Flat int

	TargetMaxHP    float64
	TargetMaxHPLow float64
	TargetHP       float64
	TargetDefence  float64
	OwnHP          float64
	OwnHPOdds      float64
	AttackCap      float64
	LifeBlow       float64
	OwnLifeBlow    float64
	LifeCap        float64
	MinDamage      int
	KillChance     float64
	ExecuteBelow   float64

	LifeSteal     float64
	SelfHeal      float64
	HealLost      bool
	HealOnKill    bool
	DrainMP       float64
	DrainSP       int
	CostHP        float64
	CostMP        float64
	ShareHP       float64
	NeedHP        float64
	ShareMP       float64
	SelfStun      int
	SelfStunState int
	Sacrifice     bool
	Cleanse       int
	CleanseOdd    float64

	HealHP     float64
	HealPower  float64
	HealWounds bool
	HealFromMP float64
	HealMP     float64
	HealSP     int
	FixedHP    int
	FixedMP    int
	LifeToMana float64
	ManaToLife float64
	Revive     bool
	BossWeaker bool
	NeedsGap   bool
	RepeatOdds float64

	HitOdds       float64
	MissHealMP    float64
	LifeOdds      float64
	LifeElse      float64
	LowLife       [2]LifeRate
	OverkillShare float64
	Aim           int
	Pierce        float64
	AgilityHurt   float64
	ManaNow       float64
	ManaOwn       float64
	ManaLeft      float64
	CleanseTwo    float64
	TargetCostHP  float64
}

type LifeRate struct {
	Below float64
	Rate  float64
}

func (r SkillRule) rateAt(life float64, usual float64) float64 {
	for _, low := range r.LowLife {
		if life <= low.Below {
			usual = low.Rate
		}
	}
	return usual
}

func (r SkillRule) Hurts() bool {
	return r.MaxRate > 0 || r.TargetMaxHP > 0 || r.TargetHP > 0 || r.TargetDefence > 0 || r.OwnHP > 0 || r.LifeBlow > 0 || r.OwnLifeBlow > 0 || r.Flat > 0 || r.KillChance > 0 || r.ExecuteBelow > 0
}

func (r SkillRule) Heals() bool {
	return r.HealHP > 0 || r.HealPower > 0 || r.HealFromMP > 0 || r.HealMP > 0 || r.HealSP > 0 || r.FixedHP > 0 || r.FixedMP > 0 || r.LifeToMana > 0 || r.ManaToLife > 0 || r.Revive
}

func (r SkillRule) Empty() bool {
	return !r.Hurts() && !r.Heals() && r.DrainMP == 0 && r.DrainSP == 0 && r.ManaNow == 0 && r.Cleanse == 0
}
