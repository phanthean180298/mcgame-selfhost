// Open-sourced by BaoLT

// How many blows a chain has and how strong each one is. After every blow that lands, the chain chance is rolled again.
// A plain attack of a character or a pet goes on with whole plain attacks, 11 blows at most: the player wiki says it may
// strike on and on, "Tối đa là 11 Hits" (https://vuaphapthuat.fandom.com/vi/wiki/, page Battle Stats). The wiki names no
// weaker blow, so each has the full strength of a plain attack; that is a reading, not a number of the original.
// A skill whose text lets the damage grow with every blow (Hồng Liên Xung Trảm: 0.8, then 0.4 more each time at level 10)
// has 11 blows at most, 12 above 120 chain and 13 from 125, as the owner settled it (30 December 2026, blow_limits.go). 11 blows give 30.8
// times the attack, which fits the "3000%+" of a player on the forum of the original.
// Three magic skills of pets (LongChain, named in chain_growth.go) go on like a plain attack, 11 blows at most, each as
// strong as the first. One that reaches several targets chooses them anew for every blow, one roll for all: whoever still
// stands stays, and the places of the fallen go to others (chain_targets.go), as the owner asked (31 December 2026).
// A chain on one target goes on with somebody else when that one falls, and so does the chain of a counter (nextInChain in
// chain_targets.go), as the owner asked (31 December 2026). Monsters still stop there.
// The first deed of every blow after the first carries its number for the client. A LongChain skill and one
// that grows also tell their name again there, so that the name shows with every blow, as the owner asked.
// When a character or a pet strikes back, its chain chance is also weighed by its counter rate. For a character 80% of it
// always counts and the other 20% grow with the counter rate: with 50 chain a counter rate of 40 gives a chance of 44% and one of
// 70 gives 47%. For a pet the part that grows is 70%, so a full counter rate raises its chain by half, but never above 75%; a pet
// whose own chain is higher keeps that. The owner chose these numbers (30 December 2026); no source of the original has them.
// They stand in counter_rates.go and can be changed on the admin page.
// Any other skill of a character or a pet has one more blow, as strong as the first: the owner wants every chained blow at
// 100% (30 December 2026). Monsters keep one more blow of ComboDamageMulti.
package combat

import (
	"math/rand"

	"mcgame-server/internal/domain/skill"
)

type chainRule struct {
	more       int
	share      float64
	growth     float64
	answer     *counterChain
	answerRate float64
}

var (
	oneMoreFull = chainRule{more: 1, share: 1}
	oneMoreBlow = chainRule{more: 1, share: ComboDamageMulti}
)

func chainRuleOf(actor *Participant, sk *skill.SkillTemplate, actionType ActionType, limits *blowLimits) chainRule {
	limits = limits.orCurrent()
	if sk.ChainGrowth > 0 {
		return chainRule{more: limits.growing.blows(actor.Combo) - 1, share: 1, growth: sk.ChainGrowth}
	}
	if (actionType == ActionTypeAttack && actor.EntityType != ParticipantTypeCreature) || chainsLong(actor, sk) {
		return chainRule{more: limits.plain.blows(actor.Combo) - 1, share: 1}
	}
	if actor.EntityType != ParticipantTypeCreature {
		return oneMoreFull
	}
	return oneMoreBlow
}

func (r chainRule) strikingBack(fighter *Participant, weight counterChain, counterRate float64) chainRule {
	if fighter.EntityType == ParticipantTypeCreature {
		return r
	}
	r.answer, r.answerRate = &weight, counterRate
	return r
}

func (r chainRule) goesOn(actor *Participant) bool {
	if r.answer == nil {
		return CheckCombo(actor)
	}
	return rand.Float64()*fullChain < r.answer.chance(actor.Combo, r.answerRate)
}

func chainsLong(actor *Participant, sk *skill.SkillTemplate) bool {
	return sk != nil && sk.LongChain && actor.EntityType != ParticipantTypeCreature
}

func (tp *TurnProcessor) chainVolleys(actor *Participant, next func() []*Participant, sk *skill.SkillTemplate, skillID int, first []*BattleAction) []*BattleAction {
	landed := false
	for _, action := range first {
		landed = landed || (action.ActorID == actor.ID && action.ActionType == ActionTypeSkill && !action.IsMiss)
	}
	actions := []*BattleAction{}
	rule := chainRuleOf(actor.timedView(), sk, ActionTypeSkill, tp.battle.blowLimits)
	for number := 1; landed && number <= rule.more && actor.IsAlive; number++ {
		targets := next()
		if len(targets) == 0 || !rule.goesOn(actor.timedView()) {
			break
		}
		volley := []*BattleAction{}
		for _, target := range targets {
			if target.IsAlive {
				volley = append(volley, tp.buildComboActions(actor, target, rule.blow(sk, number), ActionTypeSkill, skillID, actor.CurrentMP)...)
			}
		}
		actions = append(actions, tellChain(volley, actor, sk, number)...)
	}
	return actions
}

func tellChain(blow []*BattleAction, actor *Participant, sk *skill.SkillTemplate, number int) []*BattleAction {
	if len(blow) == 0 {
		return blow
	}
	first := *blow[0]
	first.ChainBlow = number
	if sk.ChainGrowth > 0 || chainsLong(actor, sk) {
		first.SkillName = sk.Name
	}
	return append([]*BattleAction{&first}, blow[1:]...)
}

func (r chainRule) blow(sk *skill.SkillTemplate, number int) *skill.SkillTemplate {
	next := *sk
	next.BaseDamage = int(float64(sk.BaseDamage) * r.share)
	next.Multiplier = sk.Multiplier*r.share + r.growth*float64(number)
	return &next
}

func (tp *TurnProcessor) chainBlows(
	actor, target *Participant,
	sk *skill.SkillTemplate,
	rule chainRule,
	actionType ActionType,
	skillID int,
	actorNewMP int,
	walks bool,
) ([]*BattleAction, *Participant) {
	actions, struck := []*BattleAction{}, target
	for number := 1; number <= rule.more && actor.IsAlive && rule.goesOn(actor.timedView()); number++ {
		if !target.IsAlive {
			next := tp.nextInChain(actor, target, sk, actionType, skillID)
			if next == nil {
				break
			}
			target = next
			if walks {
				actions = append(actions, tp.walkOnTo(actor, target, actorNewMP)...)
			}
		}
		blow := tp.buildComboActions(actor, target, rule.blow(sk, number), actionType, skillID, actorNewMP)
		actions = append(actions, tellChain(blow, actor, sk, number)...)
		if blow[0].IsMiss {
			break
		}
		struck = target
	}
	return actions, struck
}
