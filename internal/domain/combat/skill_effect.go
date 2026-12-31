// Plays the part of a skill that its SkillRule and BuffRule describe: how hard one hit is,
// what a hit takes from the attacker's side, healing, and the state that stays behind.
// Damage counted from HP or from the defence of the target ignores the defence; a boss
// loses no more than the same share of the caster's own HP, and cannot be killed at once.
package combat

import (
	"maps"

	"mcgame-server/internal/domain/skill"
	"mcgame-server/internal/domain/stats"
)

const (
	behaviorRelive = 12000
	stateRecoverMP = "rMp"
	stateRecoverSP = "rSp"
	stateHurtSP    = "hSp"
	stateUseSP     = "uSp"
	stateUseHP     = "uHp"
	stateNoBlow    = "noBlow"
	stateSharePain = "hSh"
	leastLifeLeft  = 1
)

func (tp *TurnProcessor) ruleOf(sk *skill.SkillTemplate) *SkillRule {
	if sk == nil {
		return nil
	}
	info := tp.getSkillInfo(sk.ID)
	if info == nil {
		return nil
	}
	return info.Rule
}

func (p *Participant) canPay(rule *SkillRule) bool {
	if rule == nil {
		return true
	}
	if p.EntityType != ParticipantTypeCreature && p.CurrentHP < shareOf(p.MaxHP, rule.NeedHP) {
		return false
	}
	life, mana := p.tableCost(rule)
	return p.CurrentMP >= shareOf(p.MaxMP, rule.CostMP)+mana && p.CurrentHP >= life && (rule.CostHP == 0 || p.CurrentHP > leastLifeLeft)
}

func (p *Participant) payFor(rule *SkillRule) {
	if rule == nil {
		return
	}
	life, mana := p.tableCost(rule)
	p.CurrentMP = max(0, p.CurrentMP-shareOf(p.MaxMP, rule.CostMP)-mana)
	if life += shareOf(p.CurrentHP, rule.CostHP); life > 0 {
		p.CurrentHP = max(leastLifeLeft, p.CurrentHP-life)
	}
}

func (p *Participant) tableCost(rule *SkillRule) (life, mana int) {
	if p.EntityType == ParticipantTypeCreature {
		return 0, 0
	}
	return shareOf(p.CurrentHP, rule.ShareHP), shareOf(p.MaxMP, rule.ShareMP)
}

func (tp *TurnProcessor) between(low, high float64) float64 {
	if low <= 0 || low >= high {
		return high
	}
	return low + tp.rng.Float64()*(high-low)
}

func (tp *TurnProcessor) strike(actor, target *Participant, sk *skill.SkillTemplate, accuracy float64) *DamageResult {
	attacker, defender := tp.attackerView(actor), tp.defenderView(target)
	rule := tp.ruleOf(sk)
	if rule == nil {
		return CalculateDamageWithPosition(attacker, defender, sk, accuracy)
	}
	if rule.NeedsGap && !tp.hasGap(target) {
		return &DamageResult{IsMiss: true}
	}
	if rule.HitOdds > 0 && !tp.lucky(rule.HitOdds) {
		return &DamageResult{IsMiss: true, State: target.refill(shareOf(target.MaxMP, rule.MissHealMP), 0)}
	}
	if rule.Aim != 0 || rule.Pierce != 0 {
		changed := *attacker
		changed.Hit, changed.Defy = changed.Hit+rule.Aim, changed.Defy+rule.Pierce
		attacker = &changed
	}
	rated := *sk
	rated.Multiplier = rule.rateAt(actor.lifeShare(), tp.between(rule.MinRate, rule.MaxRate))
	if rule.LifeBlow > 0 {
		rated.BaseDamage, rated.Multiplier = 0, attacker.rateFor(shareOf(actor.lifeBeforePay, rule.LifeBlow), sk)
	}
	if rule.OwnLifeBlow > 0 {
		rated.Multiplier += attacker.rateFor(shareOf(actor.MaxHP, rule.OwnLifeBlow), sk)
	}
	result := CalculateDamageWithPosition(attacker, defender, &rated, accuracy)
	if result.IsMiss {
		return result
	}
	if rated.Multiplier == 0 {
		result.Damage, result.IsCritical = 0, false
	}
	result.Damage = max(result.Damage+rule.Flat+int(rule.AgilityHurt*float64(actor.Agility))+tp.lifeDamage(attacker, defender, rule), rule.MinDamage)
	result.Damage += shareOf(result.Damage, tp.chainedShare(actor, sk, result.IsCritical))
	if rule.LifeCap > 0 {
		result.Damage = min(result.Damage, shareOf(target.MaxHP, rule.LifeCap))
	}
	if rule.OverkillShare > 0 && result.Damage >= target.CurrentHP {
		result.Damage = shareOf(target.CurrentHP, rule.OverkillShare)
	}
	if target.BossFlag > 0 {
		return result
	}
	weak := float64(target.CurrentHP)*fullChance < rule.ExecuteBelow*float64(target.MaxHP)
	result.IsKill = weak || (rule.KillChance > 0 && tp.lucky(rule.KillChance))
	return result
}

func (p *Participant) rateFor(blow int, sk *skill.SkillTemplate) float64 {
	own := p.Attack
	if isMagic(sk) {
		own = p.MagicAttack
	}
	return float64(blow) / (float64(max(1, own)) * p.attackScale())
}

func (tp *TurnProcessor) lifeDamage(actor, target *Participant, rule *SkillRule) int {
	whole, current := target.MaxHP, target.CurrentHP
	if target.BossFlag > 0 {
		whole, current = min(whole, actor.MaxHP), min(current, actor.MaxHP)
	}
	wholeShare := tp.between(rule.TargetMaxHPLow, rule.TargetMaxHP)
	if rule.LifeOdds > 0 && !tp.lucky(rule.LifeOdds) {
		wholeShare = rule.LifeElse
	}
	damage := shareOf(whole, wholeShare) + shareOf(current, rule.TargetHP)
	if rule.OwnHPOdds == 0 || tp.lucky(rule.OwnHPOdds) {
		damage += shareOf(actor.MaxHP, rule.OwnHP)
	}
	damage += shareOf(target.MagicDefense, rule.TargetDefence)
	if rule.AttackCap > 0 {
		damage = min(damage, int(rule.AttackCap*float64(max(actor.Attack, actor.MagicAttack))))
	}
	if rule.BossWeaker && target.BossFlag > 0 {
		damage = int(float64(damage) * weakShare)
	}
	return damage
}

func (tp *TurnProcessor) softenHit(actor, target *Participant, result *DamageResult, magic bool) {
	result.Damage = tp.sharePain(target, tp.absorb(target, result.Damage, magic))
	if result.IsKill && result.Damage > 0 {
		result.Damage = max(result.Damage, target.CurrentHP)
	}
	result.Damage = target.drinkHit(result.Damage, magic)
	if result.Damage < target.CurrentHP || target.DeathImmuneUsed {
		return
	}
	chance := float64(target.EffStats.Get(stats.PropDeathImmune)-actor.EffStats.Get(stats.PropBreakDeathImmune)) / statePerMille
	chance += target.timedPoints(stats.PropDeathImmune)
	if chance > 0 && tp.lucky(chance) {
		target.DeathImmuneUsed = true
		result.Damage, result.IsDeathSave, result.IsCritical = 0, true, false
	}
}

func (p *Participant) drinkHit(damage int, magic bool) int {
	wanted := EffectAbsorbPhysical
	if magic {
		wanted = EffectAbsorbMagic
	}
	for index, timed := range p.timedBuffs {
		if timed.spent() {
			continue
		}
		for _, buff := range timed.rule.Effects {
			if buff.Effect == wanted && damage > 0 {
				p.timedBuffs[index].hits++
				drunk := min(damage, shareOf(timed.mana, buff.Percent*timed.share))
				damage -= drunk
				p.Heal(healReceived(p, drunk))
			}
		}
	}
	return damage
}

func (p *Participant) reflectedHit(damage int) int {
	reflected := 0
	for _, timed := range p.timedBuffs {
		for _, buff := range timed.rule.Effects {
			if buff.Effect != EffectReflectPhysical {
				continue
			}
			back := shareOf(damage, buff.Percent*timed.share)
			if timed.rule.ReflectCap > 0 {
				back = min(back, timed.rule.ReflectCap)
			}
			if timed.rule.ReflectCapMP > 0 {
				back = min(back, shareOf(timed.mana, timed.rule.ReflectCapMP))
			}
			reflected += back
		}
	}
	return reflected
}

func (tp *TurnProcessor) takeHit(target *Participant, damage int) {
	target.TakeDamage(damage)
	if tp.statusManager.OnDamageTaken(target.ID, damage) {
		target.wokenUp = append(target.wokenUp, target.loseBuff(func(b timedBuff) bool { return b.rule.Status == StatusSleep })...)
	}
}

func hitState(target *Participant, result *DamageResult) map[string]interface{} {
	state := map[string]interface{}{}
	if result.IsDeathSave {
		state[stateReborn] = target.CurrentHP
	}
	if target.painShared != nil {
		state[stateSharePain] = target.painShared
		target.painShared = nil
	}
	for key, value := range target.spiritFromBlow(result.Damage) {
		state[key] = value
	}
	if len(target.wokenUp) > 0 {
		state[stateBuffDrop] = target.wokenUp
		target.wokenUp = nil
	}
	if len(state) == 0 {
		return nil
	}
	return state
}

func (p *Participant) refill(mana, spirit int) map[string]interface{} {
	state := map[string]interface{}{}
	if mana > 0 && p.MaxMP > 0 {
		p.CurrentMP = min(p.MaxMP, p.CurrentMP+mana)
		state[stateRecoverMP] = p.CurrentMP
	}
	if spirit > 0 && p.MaxSP > 0 {
		p.CurrentSP = min(p.MaxSP, p.CurrentSP+spirit)
		state[stateRecoverSP] = p.CurrentSP
	}
	return state
}

func (p *Participant) lifeShare() float64 {
	return float64(p.CurrentHP) * fullChance / float64(max(1, p.MaxHP))
}

func (p *Participant) manaTaken(actor *Participant, rule *SkillRule) int {
	taken := shareOf(p.MaxMP, rule.DrainMP)
	if rule.ManaNow > 0 {
		wanted := shareOf(p.CurrentMP, rule.ManaNow) + shareOf(actor.CurrentMP, rule.ManaOwn)
		taken += min(wanted, p.CurrentMP-shareOf(p.CurrentMP, rule.ManaLeft))
	}
	if rule.BossWeaker && p.BossFlag > 0 {
		taken = int(float64(taken) * weakShare)
	}
	return taken
}

func (p *Participant) drain(actor *Participant, rule *SkillRule) map[string]interface{} {
	state := map[string]interface{}{}
	if taken := p.manaTaken(actor, rule); taken > 0 && p.CurrentMP > 0 {
		p.CurrentMP = max(0, p.CurrentMP-taken)
		state[stateHurtMP] = p.CurrentMP
	}
	if rule.DrainSP > 0 && p.CurrentSP > 0 {
		p.CurrentSP = max(0, p.CurrentSP-rule.DrainSP)
		state[stateHurtSP] = p.CurrentSP
	}
	return state
}

func addState(action *BattleAction, state map[string]interface{}) {
	if len(state) == 0 {
		return
	}
	merged := maps.Clone(state)
	maps.Copy(merged, action.TargetState)
	action.TargetState = merged
}

func (tp *TurnProcessor) rollBuff(actor, target *Participant, rule *BuffRule) map[string]interface{} {
	if !target.IsAlive || (rule.NoBoss && target.BossFlag > 0) {
		return nil
	}
	if len(rule.OneOf) > 0 {
		rule = rule.OneOf[tp.rng.Intn(len(rule.OneOf))]
	}
	rate := rule.Rate / fullChance
	if target.Side != actor.Side {
		rate = debuffRate(rate, actor, target)
		if rule.Resist > 0 {
			rate += float64(actor.EffStats.Get(rule.Boost)-target.EffStats.Get(rule.Resist)) / (fullChance * statePerMille)
		}
	}
	if rule.Status == StatusBound && target.BossFlag > 0 {
		rate *= weakShare
	}
	if tp.rng.Float64() >= rate {
		return nil
	}
	freed := tp.releaseGuard(target, rule)
	state := tp.holdBuff(actor, target, rule)
	if len(freed) == 0 {
		return state
	}
	both := map[string]interface{}{stateBuffDrop: freed}
	maps.Copy(both, state)
	return both
}

func (tp *TurnProcessor) finishSkill(actor *Participant, info *SkillInfo, attack []*BattleAction) []*BattleAction {
	rule := info.Rule
	if rule == nil {
		rule = &SkillRule{}
	}
	last := map[string]*BattleAction{}
	order := []*Participant{}
	dealt, killed := 0, false
	for _, action := range attack {
		if action.ActorID != actor.ID || action.ActionType != ActionTypeSkill || action.IsMiss {
			continue
		}
		target := tp.battle.GetParticipant(action.TargetID)
		if target == nil {
			continue
		}
		if last[target.ID] == nil {
			order = append(order, target)
		}
		last[target.ID] = action
		dealt += action.Damage
		killed = killed || !target.IsAlive
	}
	if len(order) == 0 {
		return nil
	}
	for _, target := range order {
		if !target.IsAlive {
			continue
		}
		addState(last[target.ID], target.drain(actor, rule))
		if info.Buff != nil && !info.Buff.Good {
			addState(last[target.ID], tp.rollBuff(actor, target, info.Buff.after(last[target.ID].Damage)))
		}
	}
	extra := tp.ownGain(actor, rule, dealt, killed)
	if info.Buff != nil && info.Buff.Good && actor.IsAlive {
		if state := tp.rollBuff(actor, actor, info.Buff); state != nil {
			action := tp.selfAction(actor, "")
			action.Effects = nil
			addState(action, state)
			extra = append(extra, action)
		}
	}
	return append(extra, tp.ownLoss(actor, rule)...)
}

func (tp *TurnProcessor) ownGain(actor *Participant, rule *SkillRule, dealt int, killed bool) []*BattleAction {
	if !actor.IsAlive {
		return nil
	}
	gain := shareOf(dealt, rule.LifeSteal)
	switch {
	case rule.HealOnKill && !killed:
	case rule.HealLost:
		gain += shareOf(actor.MaxHP-actor.CurrentHP, rule.SelfHeal)
	default:
		gain += shareOf(actor.MaxHP, rule.SelfHeal)
	}
	extra := []*BattleAction{}
	if heal := tp.healAction(actor, gain); heal != nil {
		extra = append(extra, heal)
	}
	if count := tp.cleanseCount(rule); count > 0 {
		extra = append(extra, tp.dropAction(actor, tp.cleanse(actor, count, nil))...)
	}
	return extra
}

func (tp *TurnProcessor) ownLoss(actor *Participant, rule *SkillRule) []*BattleAction {
	extra := []*BattleAction{}
	if rule.SelfStun > 0 && actor.IsAlive {
		extra = append(extra, tp.standStill(actor, rule)...)
	}
	if rule.Sacrifice && actor.IsAlive {
		extra = append(extra, tp.hurtAction(actor, actor.CurrentHP)...)
	}
	return extra
}
