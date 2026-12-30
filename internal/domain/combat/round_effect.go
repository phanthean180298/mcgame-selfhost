// Open-sourced by BaoLT

// Effects of round buffs that are more than a stat. Percent is the size and Chance the
// odds of 100; the amounts come from the buff texts of the original data. The attack
// procs look at one attack as a whole: one enemy that was hit is drawn and rolled once,
// as the skill text says for group attacks and combos. Shown is the buff row the client
// draws on the enemy that caught the state.
package combat

import (
	"math"

	"mcgame-server/internal/domain/skill"
	"mcgame-server/internal/domain/stats"
)

type RoundEffect int

const (
	EffectNone RoundEffect = iota
	EffectHealFromAttack
	EffectDebuffResist
	EffectDebuffHit
	EffectBreakDefence
	EffectPoison
	EffectBurnMana
	EffectLostHPAttack
	EffectReflect
	EffectCutDamage
	EffectSilence
	EffectLifeSteal
	EffectLostHPPhysical
	EffectHealReceived
	EffectCleanse
	EffectCleanseBody
	EffectGuardWeakest
	EffectShieldPhysical
	EffectShieldMagic
	EffectStrikeBack
	EffectHealOnKill
	EffectChaseOnKill
	EffectImmunePhysical
	EffectImmuneMagic
	EffectReflectPhysical
	EffectAbsorbPhysical
	EffectAbsorbMagic
	EffectRegenHP
	EffectRegenFlat
	EffectRegenMP
	EffectRegenSP
	EffectRegenPower
	EffectRegenHealing
	EffectShieldHits
	EffectStateAfterSkill
	EffectFreshStart
	EffectCheapSpirit
	EffectSharePain
	EffectSelfRecover
	EffectCleanseSkin
)

const (
	lostHPStep     = 0.2
	behaviorIsHurt = 5
	stateHurtHP    = "hHp"
	stateHurtMP    = "hMp"
	effectNameDot  = "dot"
	effectNameHeal = "heal"
	effectNameMana = "mana"
	fullChance     = 100

	ShownPoison       = 2774
	ShownBreakDefence = 2777
	ShownBurnMana     = 2780
	ShownSilence      = 2783
	ShownSeal         = 2789
)

func (p *Participant) effectPercent(effect RoundEffect) float64 {
	total := 0.0
	for _, buff := range p.activeEffects {
		if buff.Effect == effect {
			total += buff.Percent
		}
	}
	for _, timed := range p.timedBuffs {
		for _, buff := range timed.rule.Effects {
			if buff.Effect == effect {
				total += buff.Percent * timed.share
			}
		}
	}
	return total
}

func shareOf(value int, percent float64) int {
	return int(math.Round(float64(value) * percent / fullChance))
}

func (tp *TurnProcessor) attackerView(actor *Participant) *Participant {
	actor = actor.timedView()
	percent := actor.effectPercent(EffectLostHPAttack)
	physical := actor.effectPercent(EffectLostHPPhysical)
	if (percent == 0 && physical == 0) || actor.MaxHP <= 0 {
		return actor
	}
	lost := float64(actor.MaxHP-actor.CurrentHP) / float64(actor.MaxHP)
	physical *= math.Floor(lost*fullChance + 1e-9)
	percent *= math.Floor(lost/lostHPStep + 1e-9)
	view := *actor
	view.Attack += actor.shareOfRoot(stats.PropPhysAtk, percent+physical)
	view.MagicAttack += actor.shareOfRoot(stats.PropMagAtk, percent)
	return &view
}

func (tp *TurnProcessor) defenderView(target *Participant) *Participant {
	target = target.timedView()
	broken := tp.statusManager.powerOf(target.ID, StatusBrokenDefence)
	if broken == 0 {
		return target
	}
	view := *target
	view.Defense = max(0, view.Defense-target.shareOfRoot(stats.PropPhysDef, float64(broken)))
	return &view
}

func cutDamage(target *Participant, damage int) int {
	return max(0, damage-shareOf(damage, target.effectPercent(EffectCutDamage)))
}

func (tp *TurnProcessor) healFromAttack(p *Participant) *BattleAction {
	percent := p.effectPercent(EffectHealFromAttack)
	if percent == 0 || !p.IsAlive || p.CurrentHP >= p.MaxHP {
		return nil
	}
	return tp.healAction(p, shareOf(max(p.Attack, p.MagicAttack), percent))
}

func healReceived(p *Participant, amount int) int {
	return max(0, amount+shareOf(amount, p.effectPercent(EffectHealReceived)))
}

func (tp *TurnProcessor) healAction(p *Participant, amount int) *BattleAction {
	if amount <= 0 {
		return nil
	}
	amount = healReceived(p, amount)
	p.Heal(amount)
	action := tp.selfAction(p, effectNameHeal)
	action.Damage = -amount
	action.TargetNewHP = p.CurrentHP
	return action
}

func (tp *TurnProcessor) selfAction(p *Participant, effect string) *BattleAction {
	return &BattleAction{
		Round:          tp.battle.CurrentRound,
		ActorID:        p.ID,
		ActorPosition:  p.Position,
		TargetID:       p.ID,
		TargetPosition: p.Position,
		ActionType:     ActionTypeAuto,
		Effects:        []string{effect},
	}
}

func (tp *TurnProcessor) hurtAction(p *Participant, damage int) []*BattleAction {
	if p.isBound() {
		return nil
	}
	p.TakeDamage(damage)
	action := tp.selfAction(p, effectNameDot)
	action.BehaviorID = behaviorIsHurt
	action.Damage = damage
	action.TargetNewHP = p.CurrentHP
	action.TargetState = map[string]interface{}{stateHurtHP: p.CurrentHP}
	actions := []*BattleAction{action}
	if !p.IsAlive {
		death := tp.selfAction(p, "")
		death.ActionType, death.Effects, death.IsNPC = ActionTypeDie, nil, p.IsNPC
		actions = append(actions, death)
	}
	return actions
}

func (tp *TurnProcessor) afterAttack(actor *Participant, attack []*BattleAction) []*BattleAction {
	struck := []*Participant{}
	seen := map[string]bool{}
	last := map[string]*BattleAction{}
	dealt, reflected, kills, usedSkill := 0, 0, 0, 0
	for _, action := range attack {
		if action == nil || action.ActorID != actor.ID || action.IsMiss || action.Damage <= 0 {
			continue
		}
		if action.ActionType != ActionTypeAttack && action.ActionType != ActionTypeSkill {
			continue
		}
		target := tp.battle.GetParticipant(action.TargetID)
		if target == nil || target.ID == actor.ID {
			continue
		}
		dealt += action.Damage
		reflected += shareOf(action.Damage, target.effectPercent(EffectReflect))
		if action.SkillType != skill.SkillTypeMagic {
			reflected += target.reflectedHit(action.Damage)
		}
		if !seen[target.ID] && target.IsAlive {
			struck = append(struck, target)
		}
		if !seen[target.ID] && !target.IsAlive && target.Side != actor.Side {
			kills++
		}
		if action.ActionType == ActionTypeSkill {
			usedSkill = action.SkillID
		}
		seen[target.ID] = true
		last[target.ID] = action
	}
	extra := []*BattleAction{}
	if len(struck) > 0 {
		target := struck[tp.rng.Intn(len(struck))]
		addState(last[target.ID], tp.rollProcs(actor, target, dealt/len(seen)))
	}
	if heal := tp.healAfterHit(actor, dealt); heal != nil {
		extra = append(extra, heal)
	}
	if reflected > 0 && actor.IsAlive {
		extra = append(extra, tp.hurtAction(actor, reflected)...)
	}
	extra = append(extra, tp.stateAfterSkill(actor, usedSkill, struck, last)...)
	extra = append(extra, tp.afterKill(actor, usedSkill, kills)...)
	extra = append(extra, tp.strikeBack(actor, struck)...)
	return extra
}

func (tp *TurnProcessor) healAfterHit(actor *Participant, dealt int) *BattleAction {
	if !actor.IsAlive || actor.CurrentHP >= actor.MaxHP {
		return nil
	}
	return tp.healAction(actor, shareOf(dealt, actor.effectPercent(EffectLifeSteal)))
}

func (tp *TurnProcessor) rollProcs(actor, target *Participant, damage int) map[string]interface{} {
	var shown map[string]interface{}
	for _, buff := range actor.allEffects() {
		status, power := StatusNormal, int(buff.Percent)
		switch buff.Effect {
		case EffectBreakDefence:
			status = StatusBrokenDefence
		case EffectPoison:
			status, power = StatusPoison, max(1, shareOf(beforeGapCut(damage, actor, target), buff.Percent))
		case EffectBurnMana:
			status = StatusBurnMana
		case EffectSilence:
			status = StatusSilence
		}
		if status == StatusNormal || tp.rng.Float64()*fullChance >= buff.Chance {
			continue
		}
		if buff.Shown > 0 {
			shown = tp.holdBuff(actor, target, &BuffRule{ID: buff.Shown, Icon: true, Rounds: buff.Rounds, Status: status})
		}
		tp.statusManager.AddEffect(target.ID, NewStatusEffect(status, buff.Rounds, power, actor.ID))
	}
	return shown
}

func (tp *TurnProcessor) statusActions(actor *Participant, turn *TurnStartResult) []*BattleAction {
	actor.lastTurn = tp.battle.CurrentRound
	actions := []*BattleAction{}
	if turn.ManaBurned > 0 && actor.CurrentMP > 0 {
		actor.CurrentMP = max(0, actor.CurrentMP-turn.ManaBurned)
		action := tp.selfAction(actor, effectNameMana)
		action.BehaviorID = behaviorIsHurt
		action.TargetState = map[string]interface{}{stateHurtMP: actor.CurrentMP}
		actions = append(actions, action)
	}
	if turn.DamageTaken > 0 {
		actions = append(actions, tp.hurtAction(actor, turn.DamageTaken)...)
	}
	return actions
}

func debuffRate(base float64, actor, target *Participant) float64 {
	hit := actor.DebuffHit + actor.timedPoints(stats.PropDebuffHit) + actor.effectPercent(EffectDebuffHit)
	resist := target.DebuffResist + target.timedPoints(stats.PropResistDebuff) + target.effectPercent(EffectDebuffResist)
	return base + (hit-resist+kindPoints(actor, target))/fullChance
}
