// The rates of one kind of state (stun, confusion, sleep, poison, rage, paralysis), the refusal of
// death and what breaks it, for pets and for the kinds Character.Effective leaves out.
// Paralysis is state 70, which the original client names LIGHT, also written as being turned to stone.
// Rates are kept per mille like the other effective stats.
package combat

import (
	"math"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/combat"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/domain/stats"
)

const ratePerMille = 10

var petRateProps = map[string]stats.PropID{
	"finalRebornRate": stats.PropDeathImmune, "finalBreakReborn": stats.PropBreakDeathImmune,
	"finalDizzy": stats.PropStunAcc, "finalConfusion": stats.PropConfuseAcc, "finalSleep": stats.PropSleepAcc,
	"finalPoison": stats.PropPoisonAcc, "finalRage": stats.PropRageAcc, "finalLight": stats.PropLightAcc,
	"finalResiDizzy": stats.PropResistStun, "finalResiConfusion": stats.PropResistConfuse, "finalResiSleep": stats.PropResistSleep,
	"finalResiPoison": stats.PropResistPoison, "finalResiRage": stats.PropResistRage, "finalResiLight": stats.PropResistLight,
}

func setBattleRate(p *combat.Participant, prop stats.PropID, percent float64) {
	p.EffStats.Set(prop, int64(math.Round(percent*ratePerMille)))
}

func addPetRates(p *combat.Participant, pet *domainpet.Pet) {
	for property, prop := range petRateProps {
		setBattleRate(p, prop, pet.PropertyNumber(property))
	}
}

func addCharacterRates(p *combat.Participant, c *character.Character) {
	setBattleRate(p, stats.PropSleepAcc, c.FinalSleep)
	setBattleRate(p, stats.PropPoisonAcc, c.FinalPoison)
	setBattleRate(p, stats.PropRageAcc, c.FinalRage)
	setBattleRate(p, stats.PropResistSleep, c.FinalResiSleep)
	setBattleRate(p, stats.PropResistPoison, c.FinalResiPoison)
	setBattleRate(p, stats.PropResistRage, c.FinalResiRage)
	setBattleRate(p, stats.PropLightAcc, c.FinalLight)
	setBattleRate(p, stats.PropResistLight, c.FinalResiLight)
}
