// Open-sourced by BaoLT

// How many blows a chain has and how strong each one is. After every blow that lands, the chain chance is rolled again.
// A plain attack of a character or a pet goes on with whole plain attacks, 11 blows at most: the player wiki says it may
// strike on and on, "Tối đa là 11 Hits" (https://vuaphapthuat.fandom.com/vi/wiki/, page Battle Stats). The wiki names no
// weaker blow, so each has the full strength of a plain attack; that is a reading, not a number of the original.
// A skill whose text lets the damage grow with every blow (Hồng Liên Xung Trảm: 0.8, then 0.4 more each time at level 10)
// has 11 blows at most, 12 from 120 chain and 13 from 125, as the owner remembers it (30 December 2026). 11 blows give 30.8
// times the attack, which fits the "3000%+" of a player on the forum of the original.
// Three magic skills of pets (LongChain, named in chain_growth.go) go on like a plain attack, 11 blows at most, each as
// strong as the first. One that reaches several targets strikes all who still stand with every blow, one roll for all.
// The first deed of every blow after the first carries its number for the client. A LongChain skill also tells its name
// again there, so that the name shows with every blow, as the owner asked.
// When a character or a pet strikes back, its chain chance is also weighed by its counter rate. For a character 80% of it
// always counts and the other 20% grow with the counter rate: with 50 chain a counter rate of 40 gives a chance of 44% and one of
// 70 gives 47%. For a pet the part that grows is 70%, so a full counter rate raises its chain by half, but never above 90%; a pet
// whose own chain is higher keeps that. The owner chose these numbers (30 December 2026); no source of the original has them.
// Any other skill of a character or a pet has one more blow, as strong as the first: the owner wants every chained blow at
// 100% (30 December 2026). Monsters keep one more blow of ComboDamageMulti.
package combat

import (
	"math/rand"
	"slices"

	"mcgame-server/internal/domain/skill"
)

const (
	mostGrowingBlows = 13
	chainForTwelve   = 120.0
	chainForThirteen = 125.0
	counterBase      = 0.8
	heroCounterPart  = 0.2
	petCounterPart   = 0.7
	petCounterTop    = 90.0
	fullChain        = 100.0
)

type chainRule struct {
	more   int
	share  float64
	growth float64
	weight float64
	top    float64
}

var (
	oneMoreFull = chainRule{more: 1, share: 1}
	oneMoreBlow = chainRule{more: 1, share: ComboDamageMulti}
)

func chainRuleOf(actor *Participant, sk *skill.SkillTemplate, actionType ActionType) chainRule {
	if sk.ChainGrowth > 0 {
		return chainRule{more: growingBlows(actor.Combo) - 1, share: 1, growth: sk.ChainGrowth}
	}
	if (actionType == ActionTypeAttack && actor.EntityType != ParticipantTypeCreature) || chainsLong(actor, sk) {
		return chainRule{more: maxComboHits - 1, share: 1}
	}
	if actor.EntityType != ParticipantTypeCreature {
		return oneMoreFull
	}
	return oneMoreBlow
}

func (r chainRule) strikingBack(fighter *Participant, counterRate float64) chainRule {
	if fighter.EntityType == ParticipantTypeCreature {
		return r
	}
	part := heroCounterPart
	if fighter.EntityType == ParticipantTypePet {
		part, r.top = petCounterPart, petCounterTop
	}
	r.weight = counterBase + part*clampFloat(counterRate/100, 0, 1)
	return r
}

func (r chainRule) goesOn(actor *Participant) bool {
	if r.weight == 0 {
		return CheckCombo(actor)
	}
	chain := min(actor.Combo, fullChain)
	return rand.Float64()*fullChain < min(chain*r.weight, max(chain, r.top))
}

func chainsLong(actor *Participant, sk *skill.SkillTemplate) bool {
	return sk != nil && sk.LongChain && actor.EntityType != ParticipantTypeCreature
}

func (tp *TurnProcessor) chainVolleys(actor *Participant, targets []*Participant, sk *skill.SkillTemplate, skillID int, first []*BattleAction) []*BattleAction {
	landed := false
	for _, action := range first {
		landed = landed || (action.ActorID == actor.ID && action.ActionType == ActionTypeSkill && !action.IsMiss)
	}
	actions := []*BattleAction{}
	rule := chainRuleOf(actor.timedView(), sk, ActionTypeSkill)
	for number := 1; landed && number <= rule.more && actor.IsAlive && anyAlive(targets) && rule.goesOn(actor.timedView()); number++ {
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
	if chainsLong(actor, sk) {
		first.SkillName = sk.Name
	}
	return append([]*BattleAction{&first}, blow[1:]...)
}

func anyAlive(targets []*Participant) bool {
	return slices.ContainsFunc(targets, func(p *Participant) bool { return p.IsAlive })
}

func growingBlows(chain float64) int {
	switch {
	case chain >= chainForThirteen:
		return mostGrowingBlows
	case chain >= chainForTwelve:
		return mostGrowingBlows - 1
	default:
		return maxComboHits
	}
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
) []*BattleAction {
	actions := []*BattleAction{}
	for number := 1; number <= rule.more && actor.IsAlive && target.IsAlive && rule.goesOn(actor.timedView()); number++ {
		blow := tp.buildComboActions(actor, target, rule.blow(sk, number), actionType, skillID, actorNewMP)
		actions = append(actions, tellChain(blow, actor, sk, number)...)
		if blow[0].IsMiss {
			break
		}
	}
	return actions
}
