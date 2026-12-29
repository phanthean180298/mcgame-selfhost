// Open-sourced by BaoLT

// Fleeing always succeeds: whoever flees acts before everybody else, and no state (sleep, stun, poison) holds them
// back. The client shows it as in the original: a few steps away (10130), then the figure fades for a second (10170)
// before the battle closes, which is why the fading step carries that second as its delay.
package combat

import (
	"go.uber.org/zap"
)

const (
	behaviorEscaped = 10170
	escapedFadeMs   = 1000
)

func (tp *TurnProcessor) flees(actorID string) bool {
	cmd := tp.commands[actorID]
	return cmd != nil && cmd.ActionType == ClientActionEscape && !cmd.QueuedLeave
}

func (tp *TurnProcessor) beginTurn(actor *Participant) *TurnStartResult {
	if tp.flees(actor.ID) {
		return NewTurnStartResult()
	}
	return tp.statusManager.ProcessTurnStart(actor.ID, actor)
}

func (tp *TurnProcessor) executeEscape(actor *Participant, queuedLeave bool) []*BattleAction {
	step := func(actionType ActionType, behavior int) *BattleAction {
		return &BattleAction{
			Round:          tp.battle.CurrentRound,
			ActorID:        actor.ID,
			ActorPosition:  actor.Position,
			TargetID:       actor.ID,
			TargetPosition: actor.Position,
			ActionType:     actionType,
			BehaviorID:     behavior,
		}
	}
	actions := []*BattleAction{step(ActionTypeFlee, 0), step(ActionTypeIdle, behaviorEscaped)}

	tp.logger.Debug("Actor fled",
		zap.String("actor_id", actor.ID),
		zap.Bool("queued_leave", queuedLeave))

	if actor.Side == SidePlayer && !queuedLeave {
		tp.battle.SetPlayerFled()
		return actions
	}

	actor.CurrentHP = 0
	actor.IsAlive = false

	return actions
}
