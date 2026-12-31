// Open-sourced by BaoLT

// Buffs that come back in a fixed cycle of rounds, such as the active skills of a
// guarding fairy. The values before the first round are kept, so each round starts
// from them and a buff that ran out leaves nothing behind. A buff with an Effect does
// not raise a stat: round_effect.go reads it while the round is played.
package combat

import "mcgame-server/internal/domain/stats"

type RoundBuff struct {
	Slot    int
	Cycle   int
	Rounds  int
	Prop    stats.PropID
	Percent float64
	Effect  RoundEffect
	Chance  float64

	SkillID        int
	TriggerSkillID int
	State          *BuffRule
	Shown          int
	MiddleFirst    bool
}

func (b RoundBuff) activeIn(round int) bool {
	if b.Cycle <= 0 || round <= b.Slot {
		return false
	}
	return (round-1-b.Slot)%b.Cycle < b.Rounds
}

func (p *Participant) roundField(prop stats.PropID) *int {
	switch prop {
	case stats.PropPhysAtk:
		return &p.Attack
	case stats.PropMagAtk:
		return &p.MagicAttack
	case stats.PropPhysDef:
		return &p.Defense
	case stats.PropMagDef:
		return &p.MagicDefense
	case stats.PropSpeed:
		return &p.Speed
	default:
		return nil
	}
}

func (p *Participant) keepRoundBase() {
	if p.roundBase != nil {
		return
	}
	p.roundBase = make(map[stats.PropID]int64, len(p.RoundBuffs))
	for _, buff := range p.RoundBuffs {
		if buff.Effect == EffectNone {
			p.roundBase[buff.Prop] = p.EffStats.Get(buff.Prop)
		}
	}
}

func (p *Participant) applyRoundBuffs(round int) {
	p.activeEffects = nil
	if len(p.RoundBuffs) == 0 {
		return
	}
	p.keepRoundBase()
	percent := make(map[stats.PropID]float64, len(p.roundBase))
	for _, buff := range p.RoundBuffs {
		switch {
		case !buff.activeIn(round):
		case buff.Effect == EffectNone:
			percent[buff.Prop] += buff.Percent
		default:
			p.activeEffects = append(p.activeEffects, buff)
		}
	}
	p.roundPercent = percent
	for prop, base := range p.roundBase {
		outside := fullChance + p.OutsidePercent[prop]
		value := int64(float64(base) * (outside + percent[prop]) / outside)
		p.EffStats.Set(prop, value)
		if field := p.roundField(prop); field != nil {
			*field = int(value)
		}
	}
}

func (tp *TurnProcessor) startRoundBuffs() []*BattleAction {
	actions := []*BattleAction{}
	for _, participant := range tp.battle.Participants {
		if participant == nil {
			continue
		}
		actions = append(actions, tp.dropTimedBuffs(participant)...)
		participant.applyRoundBuffs(tp.battle.CurrentRound)
		actions = append(actions, tp.regenerate(participant)...)
		actions = append(actions, tp.selfRecover(participant)...)
		if action := tp.healFromAttack(participant); action != nil {
			tp.battle.AddAction(action)
			actions = append(actions, action)
		}
		for _, action := range tp.startRoundPassives(participant) {
			tp.battle.AddAction(action)
			actions = append(actions, action)
		}
	}
	return actions
}
