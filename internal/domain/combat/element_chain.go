// The element chain ("combo") of the Marksman (class 4). A magic skill may light an element over the head of its caster;
// the next element skill of the caster hurts more when it has that element.
// The whole rule is that of the reference folder of Phan (Combo_Xạ_Thủ parts 1 to 3 and Tỉ_Lệ_Bạo), approved on 30 December 2026.
// It stands above the readings of the running game of reference, where every cast seemed to light.
// A skill lights when its MP cost and the number of its group leave the same as the MP before the cast, divided by three. That is
// the same as the MP left after paying leaving the number of the group: 2 for the single skill, 1 for groups of three, 0 of five.
// Which element follows stands in the HP divided by four: 3 gives Light to the four basic elements, anything else the next of
// Water, Fire, Wind, Earth. Light always gives Dark. Dark gives Wind, Earth, Water, Fire for 0, 1, 2, 3.
// Lighting keeps the HP and the group of that cast, one record, written over by the next lighting. A skill that lights nothing
// still makes the following element wait when it is of the kept group: the element comes from the kept HP and no sign is shown.
// Of another group, or with nothing kept, no element waits.
// An element waits for the next round only and goes with the battle; the record lives on until the channel changes or the player leaves.
// HP and MP are those after the cost is paid and before the blow lands.
// A matched blow is 2.2 times a plain one and is no critical blow, so critical resistance does not touch it. A matched blow that is
// also critical is 3 times the critical one. Both hold at every level, without the passive of buff 838.
// Every lighting is followed by the state "Chuoi Nguyen To" (1125) for one more round, matched or not. The table gives that state
// no effect, so it is only shown.
// The element of a skill goes to the client with its name, because one name has several elements and each has its own picture.
// Unknown and therefore left out: whether Nguyen To Xung Kich (5658 to 5667) takes part.
package combat

import "mcgame-server/internal/domain/skill"

const (
	elementLight = 1
	elementDark  = 2
	elementWind  = 3
	elementEarth = 4
	elementWater = 5
	elementFire  = 6

	matchedShare         = 120
	matchedCriticalShare = 200
	manaCycle            = 3
	lifeCycle            = 4
	lightRemainder       = 3
	chainRounds          = 1
	chainStateID         = 1125
	stateElement         = "element"
)

var (
	litBy = map[int]int{
		elementWater: elementFire,
		elementFire:  elementWind,
		elementWind:  elementEarth,
		elementEarth: elementWater,
	}
	litByDark  = [lifeCycle]int{elementWind, elementEarth, elementWater, elementFire}
	chainMarks = map[int]int{
		elementLight: 2465,
		elementDark:  2466,
		elementEarth: 2467,
		elementFire:  2468,
		elementWind:  2469,
		elementWater: 2470,
	}
)

type ChainRecord struct {
	HP   int
	Kind skill.ChainKind
}

type paidCast struct {
	mana int
	life int
}

func followingElement(element, hp int) int {
	remainder := hp % lifeCycle
	switch {
	case element == elementLight:
		return elementDark
	case element == elementDark:
		return litByDark[remainder]
	case remainder == lightRemainder:
		return elementLight
	default:
		return litBy[element]
	}
}

func (tp *TurnProcessor) chains(actor *Participant, sk *skill.SkillTemplate) bool {
	return sk.Chain != skill.ChainNone && actor.awaitedElement > 0 && actor.awaitedElement == sk.Element &&
		tp.battle.CurrentRound <= actor.awaitedUntil
}

func (tp *TurnProcessor) chainedShare(actor *Participant, sk *skill.SkillTemplate, critical bool) float64 {
	switch {
	case !tp.chains(actor, sk):
		return 0
	case critical:
		return matchedCriticalShare
	default:
		return matchedShare
	}
}

func (tp *TurnProcessor) lightElement(actor *Participant, sk *skill.SkillTemplate, paid paidCast) []*BattleAction {
	if sk.Chain == skill.ChainNone {
		return nil
	}
	actions := tp.dropAction(actor, actor.loseBuff(isChainMark))
	actor.awaitedElement, actor.awaitedUntil = 0, tp.battle.CurrentRound+chainRounds
	lit := paid.mana%manaCycle == sk.Chain.Remainder()
	if lit {
		actor.Chain = ChainRecord{HP: paid.life, Kind: sk.Chain}
	}
	if actor.Chain.Kind != sk.Chain {
		return actions
	}
	actor.awaitedElement = followingElement(sk.Element, actor.Chain.HP)
	mark := chainMarks[actor.awaitedElement]
	if !lit || mark == 0 || !actor.IsAlive {
		return actions
	}
	for _, id := range []int{mark, chainStateID} {
		rule := &BuffRule{ID: id, Icon: true, Good: true, Rounds: chainRounds}
		actions = append(actions, tp.stateAction(actor, tp.holdBuff(actor, actor, rule))...)
	}
	return actions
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
