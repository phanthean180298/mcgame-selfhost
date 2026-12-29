// The element chain ("combo") of the Marksman (class 4). A magic skill may light an element over the head of its caster;
// the next element skill of the caster hurts more when it has that element. Which element follows stands in the skill text.
// When it lights is known from guides of players of the original (https://zhidao.baidu.com/question/404721194 and
// https://vuaphapthuat.fandom.com/vi/wiki/Combo_Xạ_Thủ, which agree): the MP left after paying, divided by three, leaves 2 for
// the single skill, 1 for the small groups and 0 for the large groups. HP that leaves 3 when divided by four lights Light
// instead; players tell this one, and one of them saw exceptions.
// The second guide also tells how a chain lives. It has no limit of rounds: plain blows, harmful states, death and the end of a
// battle leave it alone, and only going offline ends it. A chained skill passes the chain on even when its MP lights nothing
// ("hidden combo"): then no sign is shown, but the following element is still awaited. A skill of another element that lights
// nothing breaks the chain. Dark lights one of the four basic elements with equal odds
// (https://vptvui.0wn0.com/t10-topic), except level 4 of Tinh Ha Chan Dong, which lights Water.
// The size is the text of buff 838: the chain hurts 0.8 times more, 1.2 with the passive of that buff.
// Unknown and therefore left out: how much the chain raises the critical rate; what a hidden Dark skill awaits; whether
// Nguyen To Xung Kich (5658 to 5667) follows the same rule.
package combat

import "mcgame-server/internal/domain/skill"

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
	chainMarkRounds = 1_000_000
)

var (
	litBy = map[int]int{
		elementWater: elementFire,
		elementFire:  elementWind,
		elementWind:  elementEarth,
		elementEarth: elementWater,
	}
	basicElements = []int{elementWater, elementFire, elementWind, elementEarth}
	chainMarks    = map[int]int{
		elementLight: 2465,
		elementDark:  2466,
		elementEarth: 2467,
		elementFire:  2468,
		elementWind:  2469,
		elementWater: 2470,
	}
)

func nextElement(element int) int {
	if element == elementLight {
		return elementDark
	}
	return litBy[element]
}

func (tp *TurnProcessor) litElement(sk *skill.SkillTemplate, hp int) int {
	switch {
	case sk.Element == elementDark && sk.DarkLights > 0:
		return sk.DarkLights
	case sk.Element == elementDark:
		return basicElements[tp.rng.Intn(len(basicElements))]
	case sk.Element != elementLight && hp%lightCycle == lightRemainder:
		return elementLight
	default:
		return nextElement(sk.Element)
	}
}

func (p *Participant) chains(sk *skill.SkillTemplate) bool {
	return sk.Chain != skill.ChainNone && p.AwaitedElement > 0 && p.AwaitedElement == sk.Element
}

func (tp *TurnProcessor) chainedShare(actor *Participant, sk *skill.SkillTemplate) float64 {
	if !actor.chains(sk) {
		return 0
	}
	return chainPercent + actor.effectPercent(EffectElementChain)
}

func (tp *TurnProcessor) lightElement(actor *Participant, sk *skill.SkillTemplate) []*BattleAction {
	if sk.Chain == skill.ChainNone {
		return nil
	}
	chained := actor.chains(sk)
	actor.AwaitedElement = 0
	actions := tp.dropAction(actor, actor.loseBuff(isChainMark))
	if actor.CurrentMP%chainCycle != sk.Chain.Remainder() {
		if chained {
			actor.AwaitedElement = nextElement(sk.Element)
		}
		return actions
	}
	actor.AwaitedElement = tp.litElement(sk, actor.CurrentHP)
	mark := chainMarks[actor.AwaitedElement]
	if mark == 0 || !actor.IsAlive {
		return actions
	}
	rule := &BuffRule{ID: mark, Icon: true, Good: true, Rounds: chainMarkRounds}
	tp.holdBuff(actor, actor, rule)
	return append(actions, tp.stateAction(actor, map[string]interface{}{stateBuffAdd: map[string]interface{}{"id": mark}})...)
}

func isChainMark(b timedBuff) bool {
	for _, mark := range chainMarks {
		if b.rule.ID == mark {
			return true
		}
	}
	return false
}
