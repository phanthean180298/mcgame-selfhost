// Skills that do not strike: healing, raising the dead, states and cleansing. Each target
// gets one action that shows the skill on it.
package combat

import (
	"math/rand"
	"slices"

	"mcgame-server/internal/domain/skill"
)

func (tp *TurnProcessor) fallenAllies(actor *Participant, targetID string, count int) []*Participant {
	resolver := NewTargetResolver(tp.battle)
	fallen := resolver.getAllBySide(actor.Side, false)
	if chosen := resolver.resolveSelectedTarget(targetID, resolver.teamPredicate(actor), false); chosen != nil && !chosen.IsAlive {
		rest := []*Participant{chosen}
		for _, ally := range fallen {
			if ally.ID != chosen.ID {
				rest = append(rest, ally)
			}
		}
		fallen = rest
	}
	return fallen[:min(max(1, count), len(fallen))]
}

func (tp *TurnProcessor) executeSupport(actor *Participant, targets []*Participant, info *SkillInfo) []*BattleAction {
	actions := []*BattleAction{}
	rule := info.Rule
	if rule == nil {
		rule = &SkillRule{}
	}
	ownBuff := info.Buff != nil && info.Buff.Good && len(targets) > 0 && targets[0].Side != actor.Side
	for index, target := range targets {
		action := tp.supportAction(actor, target, info.Template)
		if index > 0 {
			action.SkillName, action.FrontEffID = "", 0
		}
		if !target.IsAlive {
			if rule.Revive {
				actions = append(actions, action)
				if !target.cannotRise() {
					actions = append(actions, tp.revive(target, rule))
				}
			}
			continue
		}
		tp.mend(actor, target, rule, action)
		if rule.TargetCostHP > 0 {
			target.CurrentHP = max(leastLifeLeft, target.CurrentHP-shareOf(target.MaxHP, rule.TargetCostHP))
			action.TargetNewHP = target.CurrentHP
			addState(action, map[string]interface{}{stateUseHP: target.CurrentHP})
		}
		if count := tp.cleanseCount(rule); count > 0 {
			if icons := tp.cleanse(target, count, nil); len(icons) > 0 {
				addState(action, map[string]interface{}{stateBuffDrop: icons})
			}
		}
		if target.Side != actor.Side {
			addState(action, target.drain(actor, rule))
		}
		if info.Buff != nil && !ownBuff {
			addState(action, tp.rollBuff(actor, target, info.Buff))
		}
		actions = append(actions, action)
	}
	if ownBuff {
		action := tp.supportAction(actor, actor, info.Template)
		addState(action, tp.rollBuff(actor, actor, info.Buff))
		actions = append(actions, action)
	}
	actions = append(actions, tp.ownLoss(actor, rule)...)
	if shouldTurnBackAfterStationarySkill(info.Template, false) {
		actions = append(actions, buildTurnBackAction(tp.battle.CurrentRound, actor))
	}
	return actions
}

func (tp *TurnProcessor) supportAction(actor, target *Participant, sk *skill.SkillTemplate) *BattleAction {
	return &BattleAction{
		Round:          tp.battle.CurrentRound,
		ActorID:        actor.ID,
		ActorPosition:  actor.Position,
		ActorNewMP:     actor.CurrentMP,
		TargetID:       target.ID,
		TargetPosition: target.Position,
		ActionType:     ActionTypeSkill,
		SkillID:        sk.ID,
		SkillType:      sk.SkillType,
		SkillName:      sk.Name,
		FrontEffID:     sk.FrontEffID,
		SkillEffID:     sk.SkillEffID,
		BulletID:       sk.BulletID,
		TargetNewHP:    target.CurrentHP,
		SourceState:    map[string]interface{}{stateNoBlow: true},
	}
}

func (tp *TurnProcessor) mend(actor, target *Participant, rule *SkillRule, action *BattleAction) {
	caster := actor.timedView()
	mana := shareOf(target.MaxMP, rule.HealMP) + rule.FixedMP
	amount := shareOf(target.MaxHP, rule.HealHP) + shareOf(actor.MaxMP, rule.HealFromMP) + rule.FixedHP
	if rule.HealPower > 0 || rule.Flat > 0 {
		amount += CalculateHealing(caster, &skill.SkillTemplate{
			SkillType: skill.SkillTypeHeal, BaseDamage: rule.Flat, Multiplier: rule.HealPower / fullChance,
		})
	}
	if amount > 0 {
		amount = healReceived(target, amount)
		target.Heal(amount)
		action.Damage, action.TargetNewHP = -amount, target.CurrentHP
	}
	addState(action, target.refill(mana, rule.HealSP))
	tp.turnOver(target, rule, action)
}

func (tp *TurnProcessor) revive(target *Participant, rule *SkillRule) *BattleAction {
	tp.statusManager.ClearEffects(target.ID)
	target.loseBuff(func(timedBuff) bool { return true })
	target.shield = damageShield{}
	share := rule.HealHP
	if share == 0 {
		share = min(fullChance, rule.HealPower)
	}
	target.IsAlive = true
	target.CurrentHP = min(target.MaxHP, max(leastLifeLeft, shareOf(target.MaxHP, share)))
	action := tp.selfAction(target, effectNameHeal)
	action.BehaviorID = behaviorRelive
	action.Damage, action.TargetNewHP = -target.CurrentHP, target.CurrentHP
	return action
}

func (p *Participant) cannotRise() bool {
	return slices.ContainsFunc(p.timedBuffs, func(b timedBuff) bool { return b.rule.NoRising })
}

func (tp *TurnProcessor) cleanse(p *Participant, count int, only map[StatusEffectType]bool) []int {
	bad, shown := []timedBuff{}, map[StatusEffectType]bool{}
	for _, timed := range p.timedBuffs {
		if !timed.rule.Good && !timed.rule.Lasting && timed.controls(only) {
			bad = append(bad, timed)
			shown[timed.status()] = true
		}
	}
	rand.Shuffle(len(bad), func(i, j int) { bad[i], bad[j] = bad[j], bad[i] })
	bad = bad[:min(count, len(bad))]
	gone := map[int]bool{}
	for _, timed := range bad {
		gone[timed.rule.ID] = true
		if status := timed.status(); status != StatusNormal {
			tp.statusManager.RemoveEffect(p.ID, status)
		}
	}
	icons := p.loseBuff(func(b timedBuff) bool { return gone[b.rule.ID] })
	tp.statusManager.cleanse(p.ID, count-len(bad), only, shown)
	return icons
}

func (tp *TurnProcessor) cleanseCount(rule *SkillRule) int {
	if rule.Cleanse == 0 {
		return 0
	}
	roll := tp.rng.Float64() * fullChance
	switch {
	case roll < rule.CleanseTwo:
		return 2
	case roll < rule.CleanseTwo+rule.CleanseOdd:
		return rule.Cleanse
	default:
		return 0
	}
}

func (tp *TurnProcessor) hasGap(target *Participant) bool {
	if tp.defendingIDs[target.ID] || !tp.statusManager.CanAct(target.ID) {
		return true
	}
	return slices.ContainsFunc(target.timedBuffs, func(b timedBuff) bool { return !b.rule.Good })
}
