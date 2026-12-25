// Open-sourced by BaoLT

// The blow struck back by a fighter that was hit. It can chain once by the fighter's own chain chance, as the owner
// remembers it from the published game; the client's data says nothing about it.
package combat

import (
	"mcgame-server/internal/domain/skill"

	"go.uber.org/zap"
)

const counterSkillID = 1001

func counterSkill() *skill.SkillTemplate {
	return &skill.SkillTemplate{
		ID:         counterSkillID,
		Name:       "Counter",
		SkillType:  skill.SkillTypePhysical,
		TargetType: skill.TargetTypeSingle,
		BaseDamage: 5,
		Multiplier: CounterDamageMulti,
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

	if !counterResult.IsMiss && originalAttacker.IsAlive && CheckCombo(counterAttacker.timedView()) {
		actions = append(actions, tp.buildComboActions(counterAttacker, originalAttacker, counterSkill(), ActionTypeAttack, counterSkillID, counterAttacker.CurrentMP)...)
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
