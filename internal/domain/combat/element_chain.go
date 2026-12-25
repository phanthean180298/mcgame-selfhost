// The element chain of the Marksman (class 4). A magic skill may light an element over the head of its caster; a skill of
// that element in the next round then hurts more. Which element a skill can light stands in its text.
// When it lights is known from guides of players of the original (https://zhidao.baidu.com/question/404721194): the MP left
// after paying, divided by three, leaves 2 for the single skill, 1 for the small groups and 0 for the large groups. All levels
// that guide lists agree with the MP costs of the original data. HP that leaves 3 when divided by four lights Light instead;
// players tell this one, and one of them saw exceptions.
// The size is the text of buff 838: the chain hurts 0.8 times more, 1.2 with the passive of that buff.
// Unknown and therefore left out: how much the chain raises the critical rate; which element a Dark skill lights, except level 4
// of Tinh Ha Chan Dong; whether Nguyen To Xung Kich (5658 to 5667) follows the same rule.
package combat

import (
	"slices"

	"mcgame-server/internal/domain/skill"
)

const (
	elementLight = 1
	elementDark  = 2
	elementWind  = 3
	elementEarth = 4
	elementWater = 5
	elementFire  = 6

	chainPercent    = 80
	chainCycle      = 3
	lightCycle      = 4
	lightRemainder  = 3
	chainMarkRounds = 1
)

var (
	litBy = map[int]int{
		elementWater: elementFire,
		elementFire:  elementWind,
		elementWind:  elementEarth,
		elementEarth: elementWater,
	}
	chainMarks = map[int]int{
		elementLight: 2465,
		elementDark:  2466,
		elementEarth: 2467,
		elementFire:  2468,
		elementWind:  2469,
		elementWater: 2470,
	}
)

func chainElement(sk *skill.SkillTemplate, hp int) int {
	switch {
	case sk.Element == elementLight:
		return elementDark
	case sk.Element == elementDark:
		return sk.DarkLights
	case hp%lightCycle == lightRemainder:
		return elementLight
	default:
		return litBy[sk.Element]
	}
}

func (p *Participant) hasChainMark(element int) bool {
	mark := chainMarks[element]
	return mark > 0 && slices.ContainsFunc(p.timedBuffs, func(b timedBuff) bool { return b.rule.ID == mark })
}

func (tp *TurnProcessor) chainedShare(actor *Participant, sk *skill.SkillTemplate) float64 {
	if sk.Chain == skill.ChainNone || !actor.hasChainMark(sk.Element) {
		return 0
	}
	return chainPercent + actor.effectPercent(EffectElementChain)
}

func (tp *TurnProcessor) lightElement(actor *Participant, sk *skill.SkillTemplate) []*BattleAction {
	if sk.Chain == skill.ChainNone || !actor.IsAlive {
		return nil
	}
	actor.loseBuff(func(b timedBuff) bool {
		for _, mark := range chainMarks {
			if b.rule.ID == mark {
				return true
			}
		}
		return false
	})
	if actor.CurrentMP%chainCycle != sk.Chain.Remainder() {
		return nil
	}
	mark := chainMarks[chainElement(sk, actor.CurrentHP)]
	if mark == 0 {
		return nil
	}
	return tp.stateAction(actor, tp.holdBuff(actor, actor, &BuffRule{ID: mark, Icon: true, Good: true, Rounds: chainMarkRounds}))
}
