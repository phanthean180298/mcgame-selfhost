// Which kind of creature is strong against which: pets and monsters, by the class_id of their creature row. The one with the
// advantage gets the points as percent of damage and as points of debuff accuracy, the other one loses as much. People have
// no kind and are never touched by it. Reference folder of Phan (picture "Khắc Hệ Pet"), approved on 30 December 2026. The
// picture says that debuffs follow too and names no other number for them, so the same points are used: our reading.
package combat

const (
	kindHuman = iota + 1
	kindBeast
	kindPlant
	kindMachine
	kindDevil
	kindDragon
	kindBoss
)

const (
	largeAdvantage = 30.0
	smallAdvantage = 15.0
	bossAdvantage  = 20.0
)

var (
	largePrey = map[int]int{
		kindDevil: kindPlant, kindPlant: kindDragon, kindDragon: kindBeast,
		kindBeast: kindHuman, kindHuman: kindMachine, kindMachine: kindDevil,
	}
	smallPrey = map[int]int{
		kindDevil: kindDragon, kindDragon: kindHuman, kindHuman: kindDevil,
		kindPlant: kindBeast, kindBeast: kindMachine, kindMachine: kindPlant,
	}
)

func kindPoints(attacker, defender *Participant) float64 {
	return advantageOver(attacker.Kind, defender.Kind) - advantageOver(defender.Kind, attacker.Kind)
}

func advantageOver(kind, other int) float64 {
	switch {
	case kind < kindHuman || other < kindHuman || kind == other:
		return 0
	case kind == kindBoss:
		return bossAdvantage
	case largePrey[kind] == other:
		return largeAdvantage
	case smallPrey[kind] == other:
		return smallAdvantage
	}
	return 0
}
