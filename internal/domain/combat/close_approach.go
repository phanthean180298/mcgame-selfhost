// A skill of the close kind is struck beside its target, as the owner asked on 30 December 2026. On one target the way
// there and back is told as steps of their own. On several the cast carries a mark, and the client walks to the first of
// them and home after the blows. An order at somebody who is bound does nothing, but the way is walked all the same.
// None of this changes damage, the order of turns or who may strike back.
package combat

import "mcgame-server/internal/domain/skill"

const stateNear = "near"

func markNear(actions []*BattleAction, sk *skill.SkillTemplate) {
	if !skillRequiresApproach(sk) || len(actions) == 0 {
		return
	}
	first := actions[0]
	if first.SourceState == nil {
		first.SourceState = map[string]interface{}{}
	}
	first.SourceState[stateNear] = true
}

func (tp *TurnProcessor) chosenAmong(targets []*Participant, chosenID string) *Participant {
	for _, target := range targets {
		if target.ID == chosenID || target == participantByPositionString(tp.battle, chosenID) {
			return target
		}
	}
	if len(targets) == 0 {
		return nil
	}
	return targets[0]
}

func (tp *TurnProcessor) castInVain(actor, aim *Participant, sk *skill.SkillTemplate, skillID int) []*BattleAction {
	round := tp.battle.CurrentRound
	cast := &BattleAction{
		Round:         round,
		ActorID:       actor.ID,
		ActorPosition: actor.Position,
		ActionType:    ActionTypeSkill,
		SkillID:       skillID,
		SkillType:     skillTypeOfTemplate(sk),
		SkillName:     sk.Name,
		IsMiss:        true,
	}
	walks := aim != nil && aim != actor && skillRequiresApproach(sk)
	if aim != nil {
		cast.TargetID, cast.TargetPosition = aim.ID, aim.Position
		cast.SourceState = map[string]interface{}{stateNoBlow: true}
	}
	if !walks {
		actions := []*BattleAction{cast}
		if shouldTurnBackAfterStationarySkill(sk, false) {
			actions = append(actions, buildTurnBackAction(round, actor))
		}
		return actions
	}
	cast.SkillName = ""
	cast.BehaviorID = resolveSkillBehaviorID(ActionTypeSkill, sk)
	towards := func(kind ActionType, name string) *BattleAction {
		return &BattleAction{Round: round, ActorID: actor.ID, ActorPosition: actor.Position, TargetID: aim.ID, TargetPosition: aim.Position, ActionType: kind, SkillName: name}
	}
	home := &BattleAction{Round: round, ActorID: actor.ID, ActorPosition: actor.Position, TargetID: actor.ID, TargetPosition: actor.Position, ActionType: ActionTypeBack}
	return []*BattleAction{towards(ActionTypeTurnTo, sk.Name), towards(ActionTypeMoveToTarget, ""), cast, home, buildTurnBackAction(round, actor)}
}
