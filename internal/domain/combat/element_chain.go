// The element chain ("combo") of the Marksman (class 4). A magic skill may light an element over the head of its caster;
// the next element skill of the caster hurts more when it has that element. Which element follows stands in the skill text.
// Every element skill lights: watched on 29 December 2026 on the running game Phan named as the reference, seven casts of seven
// lit, whatever was left of MP or HP. Guides of players (https://zhidao.baidu.com/question/404721194 and
// https://vuaphapthuat.fandom.com/vi/wiki/Combo_Xạ_Thủ) tell a rule of MP divided by three and of HP divided by four; the seven
// casts contradict both, so it is not used. Two of the seven lit Light instead of the following element, so the share of Light is
// a guess from few casts.
// Plain blows, harmful states, death and the end of a battle leave the chain alone, only going offline ends it (second guide).
// Dark lights one of the four basic elements with equal odds (https://vptvui.0wn0.com/t10-topic), except level 4 of
// Tinh Ha Chan Dong, which lights Water.
// The size is the text of buff 838: the chain hurts 0.8 times more, 1.2 with the passive of that buff.
// Every lighting is followed by the state "Chuoi Nguyen To" (1125) for one more round, matched or not, as on the same reference
// game. The table gives that state no effect, so it is only shown.
// The element of a skill goes to the client with its name, because one name has several elements and each has its own picture.
// Unknown and therefore left out: how much the chain raises the critical rate, and whether Nguyen To Xung Kich (5658 to 5667)
// takes part.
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
	lightPercent    = 25
	chainMarkRounds = 1_000_000
	chainStateID    = 1125
	stateElement    = "element"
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

func (tp *TurnProcessor) litElement(sk *skill.SkillTemplate) int {
	switch {
	case sk.Element == elementDark && sk.DarkLights > 0:
		return sk.DarkLights
	case sk.Element == elementDark:
		return basicElements[tp.rng.Intn(len(basicElements))]
	case sk.Element != elementLight && tp.rng.Intn(100) < lightPercent:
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
	actions := tp.dropAction(actor, actor.loseBuff(isChainMark))
	actor.AwaitedElement = tp.litElement(sk)
	mark := chainMarks[actor.AwaitedElement]
	if mark == 0 || !actor.IsAlive {
		return actions
	}
	rule := &BuffRule{ID: mark, Icon: true, Good: true, Rounds: chainMarkRounds}
	tp.holdBuff(actor, actor, rule)
	actions = append(actions, tp.stateAction(actor, map[string]interface{}{stateBuffAdd: map[string]interface{}{"id": mark}})...)
	chain := &BuffRule{ID: chainStateID, Icon: true, Good: true, Rounds: 1}
	return append(actions, tp.stateAction(actor, tp.holdBuff(actor, actor, chain))...)
}

func tellElement(actions []*BattleAction, sk *skill.SkillTemplate) {
	if sk.Element <= 0 {
		return
	}
	for _, action := range actions {
		if action.SkillName == "" {
			continue
		}
		if action.SourceState == nil {
			action.SourceState = map[string]interface{}{}
		}
		action.SourceState[stateElement] = sk.Element
	}
}

func isChainMark(b timedBuff) bool {
	for _, mark := range chainMarks {
		if b.rule.ID == mark {
			return true
		}
	}
	return false
}
