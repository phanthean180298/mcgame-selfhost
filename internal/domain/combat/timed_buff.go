// The states a skill left on a fighter for a number of rounds. The holder keeps a state for
// that many turns of its own: when it already acted in this round, the count starts with
// the next one. The stats of the fighter stay as they are; timedView gives a copy with the
// states counted in (stat_factor.go), and only the HP limit is really moved. A state that comes again
// replaces itself. The client shows a state by the id of its buff row, and counts the rounds
// it was told down by one with every new round.
package combat

import (
	"math"

	"mcgame-server/internal/domain/stats"
)

const (
	stateBuffAdd   = "buffAdd"
	stateBuffDrop  = "buffColDel"
	stateBuffRound = "round"
	stateReborn    = "reborn"
	statePerMille  = 10
	weakShare      = 0.5
)

type timedBuff struct {
	rule  *BuffRule
	share float64
	until int
	power int
	heals float64
	mana  int
	extra int
	hits  int
	ward  string
}

func (b timedBuff) spent() bool {
	return b.rule.MaxHits > 0 && b.hits >= b.rule.MaxHits
}

func (b timedBuff) controls(only map[StatusEffectType]bool) bool {
	return only == nil || only[b.status()]
}

func (b timedBuff) status() StatusEffectType {
	switch {
	case b.rule.Status != StatusNormal:
		return b.rule.Status
	case b.rule.DotMana > 0:
		return StatusBurnMana
	case b.rule.HasDot() && b.rule.Bleed:
		return StatusBleed
	case b.rule.HasDot():
		return StatusPoison
	default:
		return StatusNormal
	}
}

func (p *Participant) allEffects() []RoundBuff {
	if len(p.timedBuffs) == 0 {
		return p.activeEffects
	}
	all := append([]RoundBuff{}, p.activeEffects...)
	for _, timed := range p.timedBuffs {
		all = append(all, timed.rule.Effects...)
	}
	return all
}

func (p *Participant) timedPoints(prop stats.PropID) float64 {
	total := 0.0
	for _, timed := range p.timedBuffs {
		for _, change := range timed.rule.Props {
			if change.Prop == prop {
				total += change.Size * timed.share
			}
		}
	}
	return total
}

func (p *Participant) timedView() *Participant {
	if len(p.timedBuffs) == 0 {
		return p
	}
	view := p
	flat, percent := map[stats.PropID]float64{}, map[stats.PropID]float64{}
	for _, timed := range p.timedBuffs {
		for _, change := range timed.rule.Props {
			if view == p {
				copied := *p
				view = &copied
			}
			size := change.Size * timed.share
			switch {
			case p.roundField(change.Prop) == nil:
				view.raise(change, size)
			case change.Flat:
				flat[change.Prop] += size
			default:
				percent[change.Prop] += size
			}
		}
	}
	if view != p {
		view.withStates(p, flat, percent)
	}
	return view
}

func (p *Participant) raise(change BuffProp, size float64) {
	switch change.Prop {
	case stats.PropAccuracy:
		p.Hit += int(size)
	case stats.PropDodge:
		p.Dodge += int(size)
	case stats.PropCounter:
		p.Counter += math.Trunc(size)
	case stats.PropCombo:
		p.Combo += math.Trunc(size)
	case stats.PropCritRate:
		p.Critical += int(size)
	case stats.PropDefy:
		p.Defy += size
	case stats.PropPhysDmgCut:
		p.ReduceHurt1 += int(size)
	case stats.PropMagDmgCut:
		p.ReduceHurt2 += int(size)
	case stats.PropResistCrit:
		p.ResiCritical += size
	case stats.PropResistDefy:
		p.ResiDefy += size
	case stats.PropFinalPhysDmgDown:
		p.PraDef += size
	case stats.PropFinalMagDmgDown:
		p.PraMagDef += size
	case stats.PropFinalPhysDmgUp:
		p.EnhPhyHurt += size
	case stats.PropFinalMagDmgUp:
		p.EnhMagicHurt += size
	}
}

func (tp *TurnProcessor) holdBuff(caster, holder *Participant, rule *BuffRule) map[string]interface{} {
	timed := timedBuff{rule: rule, share: 1, power: caster.MagicAttack, heals: healingOf(caster, holder), mana: caster.MaxMP}
	if rule.BossWeaker && holder.BossFlag > 0 {
		timed.share = weakShare
	}
	if rule.ByQuality {
		timed.share *= caster.Quality * caster.Quality
	}
	timed.until = tp.battle.CurrentRound + rule.Rounds - 1
	if holder.lastTurn == tp.battle.CurrentRound {
		timed.until++
	}
	holder.loseBuff(func(b timedBuff) bool { return b.rule.ID == rule.ID })
	timed.extra = holder.lifeGained(timed)
	holder.MaxHP += timed.extra
	holder.CurrentHP = min(holder.MaxHP, holder.CurrentHP+max(0, timed.extra))
	holder.timedBuffs = append(holder.timedBuffs, timed)
	if effect := tp.statusOf(caster, holder, timed); effect != nil {
		tp.statusManager.AddEffect(holder.ID, effect)
	}
	if rule.ShieldMP > 0 {
		tp.raiseShield(holder, timed)
	}
	if !rule.Icon {
		return nil
	}
	return map[string]interface{}{stateBuffAdd: map[string]interface{}{"id": rule.ID, stateBuffRound: timed.until - tp.battle.CurrentRound + 1}}
}

func (p *Participant) lifeGained(timed timedBuff) int {
	gained := 0
	for _, change := range timed.rule.Props {
		if change.Prop != stats.PropHP {
			continue
		}
		if change.Flat {
			gained += int(change.Size * timed.share)
		} else {
			gained += shareOf(p.MaxHP, change.Size*timed.share)
		}
	}
	return max(gained, 1-p.MaxHP)
}

func (tp *TurnProcessor) raiseShield(holder *Participant, timed timedBuff) {
	amount := shareOf(timed.mana, timed.rule.ShieldMP)
	shield := damageShield{Until: timed.until, Hits: timed.rule.ShieldHits, Limited: true}
	if timed.rule.ShieldPhysical {
		shield.Physical = amount
	}
	if timed.rule.ShieldMagic {
		shield.Magic = amount
	}
	holder.shield = shield
}

func (tp *TurnProcessor) statusOf(caster, holder *Participant, timed timedBuff) *StatusEffect {
	status := timed.status()
	if status == StatusNormal {
		return nil
	}
	rule := timed.rule
	effect := NewStatusEffect(status, rule.Rounds, 0, caster.ID)
	if rule.DotMana > 0 {
		effect.Power = int(rule.DotMana)
		return effect
	}
	if !rule.HasDot() {
		return effect
	}
	life := holder.MaxHP
	if holder.BossFlag > 0 {
		life = min(life, caster.MaxHP)
	}
	limit := 0
	if rule.DotCap > 0 {
		limit = int(rule.DotCap * float64(max(caster.Attack, caster.MagicAttack)))
	}
	effect.Power = rule.DotFlat + shareOf(life, rule.DotMaxHP*timed.share) + int(rule.DotSpell*float64(caster.MagicAttack))
	if limit > 0 {
		effect.Power = min(effect.Power, limit)
	}
	if rule.DotHP > 0 {
		effect.HPShare, effect.HPLimit = rule.DotHP*timed.share, shareOf(life, rule.DotHP)
		if limit > 0 {
			effect.HPLimit = min(effect.HPLimit, limit)
		}
	}
	return effect
}

func (p *Participant) loseBuff(gone func(timedBuff) bool) []int {
	kept, icons := []timedBuff{}, []int{}
	for _, timed := range p.timedBuffs {
		if !gone(timed) {
			kept = append(kept, timed)
			continue
		}
		p.MaxHP -= timed.extra
		p.CurrentHP = min(p.CurrentHP, p.MaxHP)
		if timed.rule.Icon {
			icons = append(icons, timed.rule.ID)
		}
	}
	p.timedBuffs = kept
	return icons
}

func (tp *TurnProcessor) dropAction(p *Participant, icons []int) []*BattleAction {
	if len(icons) == 0 {
		return nil
	}
	action := tp.selfAction(p, "")
	action.Effects, action.TargetState = nil, map[string]interface{}{stateBuffDrop: icons}
	return []*BattleAction{action}
}

func (tp *TurnProcessor) dropTimedBuffs(p *Participant) []*BattleAction {
	if len(p.timedBuffs) == 0 {
		return nil
	}
	icons := p.loseBuff(func(b timedBuff) bool {
		return (!p.IsAlive && !b.rule.Lasting) || b.until < tp.battle.CurrentRound || b.spent()
	})
	return tp.dropAction(p, icons)
}

func (tp *TurnProcessor) regenerate(p *Participant) []*BattleAction {
	if !p.IsAlive {
		return nil
	}
	life, mana, spirit := 0, 0, tp.spiritOfRound(p)
	for _, timed := range p.timedBuffs {
		for _, buff := range timed.rule.Effects {
			switch buff.Effect {
			case EffectRegenHP:
				life += shareOf(p.MaxHP, buff.Percent)
			case EffectRegenFlat:
				life += int(buff.Percent)
			case EffectRegenPower:
				life += shareOf(timed.power, buff.Percent)
			case EffectRegenHealing:
				life += int(timed.heals * buff.Percent / fullChance * p.woundedMore())
			case EffectRegenMP:
				mana += shareOf(p.MaxMP, buff.Percent)
			case EffectRegenSP:
				spirit += int(buff.Percent)
			}
		}
	}
	actions := []*BattleAction{}
	if heal := tp.healAction(p, life); heal != nil {
		actions = append(actions, heal)
	}
	if state := p.refill(mana, spirit); len(state) > 0 {
		action := tp.selfAction(p, effectNameMana)
		action.TargetState = state
		actions = append(actions, action)
	}
	return actions
}
