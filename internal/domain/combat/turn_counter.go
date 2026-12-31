// Open-sourced by BaoLT

// The blow struck back by a fighter that was hit. It chains by the fighter's own chain chance like a plain attack, 11
// blows at most for characters and pets, each as strong as a plain attack (the owner, 30 December
// 2026). The counter rate weighs lightly on that chance, see chain_blows.go. A monster keeps CounterDamageMulti and one more blow; that half strength is a number of the first commit of this
// server, no source of the original gives one.
// After an area skill only the one it was aimed at strikes back, once all blows of the skill are done (the owner, same day).
package combat

import (
	"slices"

	"mcgame-server/internal/domain/skill"

	"go.uber.org/zap"
)

const counterSkillID = 1001

func counterSkill(fighter *Participant) *skill.SkillTemplate {
	strength := 1.0
	if fighter.EntityType == ParticipantTypeCreature {
		strength = CounterDamageMulti
	}
	return &skill.SkillTemplate{
		ID:         counterSkillID,
		Name:       "Counter",
		SkillType:  skill.SkillTypePhysical,
		TargetType: skill.TargetTypeSingle,
		BaseDamage: 5,
		Multiplier: strength,
		Range:      1,
	}
}

func (tp *TurnProcessor) buildCounterActions(counterAttacker, originalAttacker *Participant) []*BattleAction {
	counterResult := CalculateCounterDamage(tp.attackerView(counterAttacker), tp.defenderView(originalAttacker))
	counterResult.Damage = cutDamage(originalAttacker, counterResult.Damage)
	if !counterResult.IsMiss {
		tp.softenHit(counterAttacker, originalAttacker, counterResult, false)
	}

	tp.logger.Debug("Counter damage calculated",
		zap.Int("damage", counterResult.Damage),
		zap.String("from", counterAttacker.ID),
		zap.String("to", originalAttacker.ID))

	actions := make([]*BattleAction, 0, 7)

	actions = append(actions, &BattleAction{
		Round:          tp.battle.CurrentRound,
		ActorID:        counterAttacker.ID,
		ActorPosition:  counterAttacker.Position,
		TargetID:       originalAttacker.ID,
		TargetPosition: originalAttacker.Position,
		ActionType:     ActionTypeTurnTo,
	})

	actions = append(actions, &BattleAction{
		Round:          tp.battle.CurrentRound,
		ActorID:        counterAttacker.ID,
		ActorPosition:  counterAttacker.Position,
		TargetID:       originalAttacker.ID,
		TargetPosition: originalAttacker.Position,
		ActionType:     ActionTypeMoveToTarget,
	})

	counterHit := &BattleAction{
		Round:          tp.battle.CurrentRound,
		ActorID:        counterAttacker.ID,
		ActorPosition:  counterAttacker.Position,
		TargetID:       originalAttacker.ID,
		TargetPosition: originalAttacker.Position,
		ActionType:     ActionTypeAttack,
		SkillID:        counterSkillID,
		Damage:         counterResult.Damage,
		IsCritical:     counterResult.IsCritical,
		IsMiss:         counterResult.IsMiss,
	}

	if !counterResult.IsMiss {
		preDamageHP := originalAttacker.CurrentHP
		tp.takeHit(originalAttacker, counterResult.Damage)
		counterHit.TargetState = hitState(originalAttacker, counterResult)
		counterHit.TargetNewHP = originalAttacker.CurrentHP
		counterHit.TargetDisplayHP = preDamageHP - counterResult.Damage
		counterHit.HasDisplayHP = true
	}
	actions = append(actions, counterHit)

	if !counterResult.IsMiss {
		actions = append(actions, &BattleAction{
			Round:          tp.battle.CurrentRound,
			ActorID:        originalAttacker.ID,
			ActorPosition:  originalAttacker.Position,
			TargetID:       counterAttacker.ID,
			TargetPosition: counterAttacker.Position,
			ActionType:     ActionTypeHurt,
		})
	}

	if !counterResult.IsMiss && !originalAttacker.IsAlive {
		actions = append(actions, &BattleAction{
			Round:          tp.battle.CurrentRound,
			ActorID:        originalAttacker.ID,
			ActorPosition:  originalAttacker.Position,
			TargetID:       originalAttacker.ID,
			TargetPosition: originalAttacker.Position,
			ActionType:     ActionTypeDie,
			IsNPC:          originalAttacker.IsNPC,
		})
	} else if !counterResult.IsMiss {
		actions = append(actions, &BattleAction{
			Round:          tp.battle.CurrentRound,
			ActorID:        originalAttacker.ID,
			ActorPosition:  originalAttacker.Position,
			TargetID:       originalAttacker.ID,
			TargetPosition: originalAttacker.Position,
			ActionType:     ActionTypeIdle,
		})
	}

	if !counterResult.IsMiss {
		view, blow := counterAttacker.timedView(), counterSkill(counterAttacker)
		rule := chainRuleOf(view, blow, ActionTypeAttack, tp.battle.blowLimits).strikingBack(counterAttacker, tp.battle.counterChains.of(counterAttacker.EntityType), view.Counter)
		blows, _ := tp.chainBlows(counterAttacker, originalAttacker, blow, rule, ActionTypeAttack, counterSkillID, counterAttacker.CurrentMP, true)
		actions = append(actions, blows...)
	}

	actions = append(actions, &BattleAction{
		Round:          tp.battle.CurrentRound,
		ActorID:        counterAttacker.ID,
		ActorPosition:  counterAttacker.Position,
		TargetID:       counterAttacker.ID,
		TargetPosition: counterAttacker.Position,
		ActionType:     ActionTypeBack,
	})

	actions = append(actions, &BattleAction{
		Round:          tp.battle.CurrentRound,
		ActorID:        counterAttacker.ID,
		ActorPosition:  counterAttacker.Position,
		TargetID:       counterAttacker.ID,
		TargetPosition: counterAttacker.Position,
		ActionType:     ActionTypeTurnBack,
	})

	return actions
}

func (tp *TurnProcessor) counterOfFocus(actor *Participant, aimedAt string, targets []*Participant, attack []*BattleAction) []*BattleAction {
	among := func(p *Participant) bool { return slices.Contains(targets, p) }
	resolver := NewTargetResolver(tp.battle)
	focus := resolver.resolveSelectedTarget(aimedAt, among, false)
	if focus == nil {
		focus = resolver.nearestMatchingTargetByPosition(aimedAt, among, false)
	}
	if focus == nil || focus.Side == actor.Side || !focus.IsAlive || !actor.IsAlive || tp.answersWithSkill(focus) {
		return nil
	}
	struck := slices.ContainsFunc(attack, func(a *BattleAction) bool {
		return a.ActorID == actor.ID && a.TargetID == focus.ID && a.ActionType == ActionTypeSkill && !a.IsMiss
	})
	if !struck || !CheckCounter(focus.timedView()) {
		return nil
	}
	return tp.buildCounterActions(focus, actor)
}
