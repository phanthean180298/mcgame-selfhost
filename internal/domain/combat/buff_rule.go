// The state a skill leaves on a fighter: a control status, damage or recovery every round,
// changed stats, a shield. Stat sizes are percent of the stat for attack, defence, speed
// and HP and plain points for the rates, unless Flat says so. Good marks a state that
// helps its holder: a skill aimed at an enemy gives such a state to the caster. ByQuality
// multiplies the stat sizes by the square of the caster's quality factor. OneOf holds the
// states of a skill that leaves one of several: each is as likely as the others. DotOfHit is a share of the blow
// that brought the state. MaxHits ends the drinking of blows after so many. NoBoss: a boss does not catch it.
// Lasting: nothing takes it away before its rounds end, not even death. NoRising: its holder cannot be raised.
package combat

import "mcgame-server/internal/domain/stats"

type BuffProp struct {
	Prop stats.PropID
	Size float64
	Flat bool
}

type BuffRule struct {
	ID         int
	Icon       bool
	Rate       float64
	Rounds     int
	Good       bool
	BossWeaker bool
	NoBoss     bool
	Lasting    bool
	NoRising   bool
	ByQuality  bool

	Status  StatusEffectType
	Bleed   bool
	Resist  stats.PropID
	Boost   stats.PropID
	Props   []BuffProp
	Effects []RoundBuff
	OneOf   []*BuffRule

	DotMaxHP float64
	DotHP    float64
	DotSpell float64
	DotFlat  int
	DotCap   float64
	DotOfHit float64
	DotMana  float64

	ShieldMP       float64
	ShieldHits     int
	ShieldPhysical bool
	ShieldMagic    bool
	ReflectCapMP   float64
	ReflectCap     int
	MaxHits        int
	Guard          bool
}

func (r *BuffRule) Add(effect RoundEffect, percent float64) {
	r.Effects = append(r.Effects, RoundBuff{Effect: effect, Percent: percent, Chance: fullChance})
}

func (r *BuffRule) HasDot() bool {
	return r.DotMaxHP > 0 || r.DotHP > 0 || r.DotSpell > 0 || r.DotFlat > 0 || r.DotMana > 0 || r.DotOfHit > 0
}

func (r *BuffRule) Empty() bool {
	return r.Status == StatusNormal && len(r.Props) == 0 && len(r.Effects) == 0 && !r.HasDot() && r.ShieldMP == 0 && !r.Guard && len(r.OneOf) == 0
}

func (r *BuffRule) after(damage int) *BuffRule {
	if r.DotOfHit == 0 {
		return r
	}
	copied := *r
	copied.DotFlat = max(1, shareOf(damage, r.DotOfHit))
	return &copied
}
