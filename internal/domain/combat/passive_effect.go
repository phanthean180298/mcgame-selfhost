// Open-sourced by BaoLT

// Passive pet skills that act during the fight: shields, cleansing, a skill used to
// strike back and what follows a kill. They ride on RoundBuff like the fairy skills, so
// they live in activeEffects. A shield lasts until it is used up, or until ShieldUntil
// when the skill gives it a last round. A new shield replaces a weaker one and never
// adds to it; a shield of a cast skill (Limited) cuts the same amount from each of a
// few hits. A fighter that is immune to one kind of damage takes none of it. A strike back and a chase cost no mana and start no further ones.
// A pet that strikes back with a skill (Phản Kích Pháp Thuật) does so instead of the plain counter, against near and far
// blows and area skills. Its chance is the chance of the skill plus its own counter: the official page only says that both
// count (https://mc.lezi.com/info.php?id=1746&tid=249), so the sum is a choice.
package combat

import (
	"math/rand"
	"slices"

	"mcgame-server/internal/domain/skill"
)

const (
	effectNameShield = "shield"
	guardShieldHits  = 3
)

type damageShield struct {
	Physical int
	Magic    int
	Until    int
	Hits     int
	Limited  bool
}

func (s damageShield) activeIn(round int) bool {
	if s.Limited && s.Hits <= 0 {
		return false
	}
	return s.Until == 0 || round <= s.Until
}

func isMagicSkill(sk *skill.SkillTemplate) bool {
	return sk != nil && sk.SkillType == skill.SkillTypeMagic
}

func (tp *TurnProcessor) absorb(target *Participant, damage int, magic bool) int {
	immune := EffectImmunePhysical
	if magic {
		immune = EffectImmuneMagic
	}
	if target.isBound() || target.effectPercent(immune) > 0 {
		return 0
	}
	if damage <= 0 || !target.shield.activeIn(tp.battle.CurrentRound) {
		return damage
	}
	pool := &target.shield.Physical
	if magic {
		pool = &target.shield.Magic
	}
	taken := min(damage, *pool)
	if target.shield.Limited {
		target.shield.Hits--
	} else {
		*pool -= taken
	}
	return damage - taken
}

func (tp *TurnProcessor) lucky(chance float64) bool {
	return tp.rng.Float64()*fullChance < chance
}

func (tp *TurnProcessor) startRoundPassives(p *Participant) []*BattleAction {
	if !p.IsAlive {
		return nil
	}
	actions := []*BattleAction{}
	for _, buff := range p.allEffects() {
		switch buff.Effect {
		case EffectCleanse:
			if tp.lucky(buff.Chance) {
				actions = append(actions, tp.dropAction(p, tp.cleanse(p, int(buff.Percent), nil))...)
			}
		case EffectCleanseBody:
			if tp.lucky(buff.Chance) {
				actions = append(actions, tp.dropAction(p, tp.cleanse(p, int(buff.Percent), bodyStatuses))...)
			}
		case EffectCleanseSkin:
			if tp.lucky(buff.Chance) {
				actions = append(actions, tp.dropAction(p, tp.cleanseSkin(p, int(buff.Percent)))...)
			}
		case EffectFreshStart:
			actions = append(actions, tp.freshStart(p, buff)...)
		case EffectShieldHits:
			amount := shareOf(p.MaxMP, buff.Percent)
			p.shield = damageShield{Physical: amount, Magic: amount, Until: tp.battle.CurrentRound, Hits: guardShieldHits, Limited: true}
			actions = append(actions, tp.selfAction(p, effectNameShield))
		case EffectGuardWeakest:
			if weakest := tp.weakestAlly(p); weakest != nil && tp.lucky(buff.Chance) {
				amount := shareOf(p.MaxMP, buff.Percent)
				weakest.shield = damageShield{Physical: amount, Magic: amount, Until: tp.battle.CurrentRound}
				actions = append(actions, tp.selfAction(weakest, effectNameShield))
			}
		}
	}
	return actions
}

func (tp *TurnProcessor) shieldBeforeActing(p *Participant) {
	for _, buff := range p.activeEffects {
		if buff.Effect != EffectShieldPhysical && buff.Effect != EffectShieldMagic {
			continue
		}
		if !tp.lucky(buff.Chance) {
			continue
		}
		amount := shareOf(p.MaxMP, buff.Percent)
		if !p.shield.activeIn(tp.battle.CurrentRound) {
			p.shield = damageShield{}
		}
		p.shield.Until = 0
		if buff.Effect == EffectShieldPhysical {
			p.shield.Physical = max(p.shield.Physical, amount)
		} else {
			p.shield.Magic = max(p.shield.Magic, amount)
		}
	}
}

func (tp *TurnProcessor) weakestAlly(p *Participant) *Participant {
	var weakest *Participant
	for _, ally := range tp.battle.Participants {
		if ally == nil || !ally.IsAlive || ally.Side != p.Side {
			continue
		}
		if weakest == nil || ally.CurrentHP < weakest.CurrentHP {
			weakest = ally
		}
	}
	return weakest
}

func (tp *TurnProcessor) answersWithSkill(p *Participant) bool {
	if !tp.statusManager.CanAct(p.ID) || !tp.statusManager.CanUseSkill(p.ID) {
		return false
	}
	return slices.ContainsFunc(p.activeEffects, func(buff RoundBuff) bool { return buff.Effect == EffectStrikeBack })
}

func (tp *TurnProcessor) strikeBack(attacker *Participant, struck []*Participant) []*BattleAction {
	actions := []*BattleAction{}
	for _, defender := range struck {
		if defender.Side == attacker.Side || !tp.answersWithSkill(defender) {
			continue
		}
		for _, buff := range defender.activeEffects {
			if buff.Effect != EffectStrikeBack || !attacker.IsAlive || !defender.IsAlive {
				continue
			}
			rate := buff.Chance + defender.timedView().Counter
			if tp.lucky(rate) {
				tp.answerRate = &rate
				actions = append(actions, tp.freeSkill(defender, attacker, buff.SkillID, true)...)
				tp.answerRate = nil
			}
		}
	}
	return actions
}

func (tp *TurnProcessor) afterKill(actor *Participant, skillID, kills int) []*BattleAction {
	actions := []*BattleAction{}
	if kills == 0 || !actor.IsAlive {
		return actions
	}
	for _, buff := range actor.activeEffects {
		if buff.TriggerSkillID != skillID || skillID <= 0 {
			continue
		}
		switch buff.Effect {
		case EffectHealOnKill:
			if heal := tp.healAction(actor, shareOf(actor.MaxHP, buff.Percent)); heal != nil {
				actions = append(actions, heal)
			}
		case EffectChaseOnKill:
			if !tp.lucky(buff.Chance) {
				continue
			}
			for _, target := range tp.chaseTargets(actor, int(buff.Percent), buff.MiddleFirst) {
				actions = append(actions, tp.freeSkill(actor, target, buff.SkillID, false)...)
			}
		}
	}
	return actions
}

func (tp *TurnProcessor) randomEnemies(actor *Participant, count int) []*Participant {
	enemies := []*Participant{}
	for _, other := range tp.battle.Participants {
		if other != nil && other.IsAlive && other.Side != actor.Side {
			enemies = append(enemies, other)
		}
	}
	tp.rng.Shuffle(len(enemies), func(i, j int) { enemies[i], enemies[j] = enemies[j], enemies[i] })
	return enemies[:min(count, len(enemies))]
}

func (tp *TurnProcessor) freeSkill(actor, target *Participant, skillID int, canChain bool) []*BattleAction {
	info := tp.getSkillInfo(skillID)
	if info == nil || info.Template == nil {
		return nil
	}
	sk := info.Template
	approach := skillRequiresApproach(sk)
	actions := tp.buildDamageActions(actor, target, sk, ActionTypeSkill, skillID, actor.CurrentMP, approach, canChain, false)
	actions = append(actions, tp.finishSkill(actor, info, actions)...)
	if shouldTurnBackAfterStationarySkill(sk, approach) {
		actions = append(actions, buildTurnBackAction(tp.battle.CurrentRound, actor))
	}
	return actions
}

var bodyStatuses = map[StatusEffectType]bool{
	StatusPoison: true, StatusDizzy: true, StatusIce: true, StatusStone: true,
	StatusSilence: true, StatusBrokenDefence: true,
}

func (m *StatusEffectManager) cleanse(participantID string, count int, only, shown map[StatusEffectType]bool) {
	harmful := []StatusEffectType{}
	for _, effect := range m.effects[participantID] {
		if effect.Type == StatusNormal || effect.Type == StatusDefence || effect.Type == StatusBound || shown[effect.Type] || (only != nil && !only[effect.Type]) {
			continue
		}
		harmful = append(harmful, effect.Type)
	}
	rand.Shuffle(len(harmful), func(i, j int) { harmful[i], harmful[j] = harmful[j], harmful[i] })
	for _, effectType := range harmful[:min(count, len(harmful))] {
		m.RemoveEffect(participantID, effectType)
	}
}
