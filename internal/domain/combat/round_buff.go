// Open-sourced by BaoLT

// Buffs that come back in a fixed cycle of rounds, such as the active skills of a
// guarding fairy. The values before the first round are kept, so each round starts
// from them and a buff that ran out leaves nothing behind.
package combat

import "mcgame-server/internal/domain/stats"

type RoundBuff struct {
	Slot    int
	Cycle   int
	Rounds  int
	Prop    stats.PropID
	Percent float64
}

func (b RoundBuff) activeIn(round int) bool {
	if b.Cycle <= 0 || round <= b.Slot {
		return false
	}
	return (round-1-b.Slot)%b.Cycle < b.Rounds
}

func (p *Participant) applyRoundBuffs(round int) {
	if len(p.RoundBuffs) == 0 {
		return
	}
	if p.roundBase == nil {
		p.roundBase = make(map[stats.PropID]int64, len(p.RoundBuffs))
		for _, buff := range p.RoundBuffs {
			p.roundBase[buff.Prop] = p.EffStats.Get(buff.Prop)
		}
	}
	percent := make(map[stats.PropID]float64, len(p.roundBase))
	for _, buff := range p.RoundBuffs {
		if buff.activeIn(round) {
			percent[buff.Prop] += buff.Percent
		}
	}
	for prop, base := range p.roundBase {
		value := int64(float64(base) * (100 + percent[prop]) / 100)
		p.EffStats.Set(prop, value)
		if prop == stats.PropSpeed {
			p.Speed = int(value)
		}
	}
}

func (tp *TurnProcessor) startRoundBuffs() {
	for _, participant := range tp.battle.Participants {
		if participant != nil {
			participant.applyRoundBuffs(tp.battle.CurrentRound)
		}
	}
}
