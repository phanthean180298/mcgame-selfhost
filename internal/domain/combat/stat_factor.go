// Attack, magic attack, both defences and speed are a root times a factor. The factor is 1 plus the sum of all percents: those from
// outside the fight (OutsidePercent), those that come back in rounds and those of the states held now. A plain number is added to the
// root, so the factor counts for it too. Root 3000 with 10% from outside and a state of 100% is 3000 x 2.1 = 6300. Source: the
// reference folder of Phan (Hệ_Số_Stat), approved on 30 December 2026. A state that lowers a stat follows the same rule, so it
// takes a share of the root and not of the whole. Monsters have no percent from outside. The HP limit is not part of this: the
// folder says that the HP state of the healer works in another way, without telling how.
package combat

import (
	"math"

	"mcgame-server/internal/domain/stats"
)

func (p *Participant) factorOf(prop stats.PropID) float64 {
	return fullChance + p.OutsidePercent[prop] + p.roundPercent[prop] + p.timedPercent[prop]
}

func (p *Participant) rootOf(prop stats.PropID) float64 {
	field, factor := p.roundField(prop), p.factorOf(prop)
	if field == nil || factor <= 0 {
		return 0
	}
	return float64(*field) * fullChance / factor
}

func (p *Participant) shareOfRoot(prop stats.PropID, percent float64) int {
	return int(math.Round(p.rootOf(prop) * percent / fullChance))
}

func (p *Participant) withStates(root *Participant, flat, percent map[stats.PropID]float64) {
	p.timedPercent = percent
	for _, prop := range []stats.PropID{stats.PropPhysAtk, stats.PropMagAtk, stats.PropPhysDef, stats.PropMagDef, stats.PropSpeed} {
		if flat[prop] == 0 && percent[prop] == 0 {
			continue
		}
		value := (root.rootOf(prop) + flat[prop]) * p.factorOf(prop) / fullChance
		*p.roundField(prop) = max(0, int(math.Round(value)))
	}
}
