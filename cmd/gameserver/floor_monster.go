// Open-sourced by BaoLT

// The monsters of the carve space. The client has no list of them, so the first five wild pets stand in.
// They are raised like a player's pet of the floor's level, with the free points spread evenly, because only
// pets fight here: the stats of map monsters are made for whole groups of players and no pet can beat them.
package main

import (
	apppet "mcgame-server/internal/application/pet"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"
)

var floorMonsterIDs = []int{1, 2, 3, 4, 7}

func floorMonster(data *gamedata.Manager) apppet.PPVEMonster {
	return func(level, place int) *domainpet.Pet {
		creature := data.GetCreature(floorMonsterIDs[place%len(floorMonsterIDs)])
		if creature == nil {
			return nil
		}
		return raisedPet(creature, level)
	}
}

func raisedPet(creature *models.CreatureTemplate, level int) *domainpet.Pet {
	raised := domainpet.NewPetFromCreature(0, creature)
	points := (level - 1) * domainpet.AttributePointsPerLevel / 5
	raised.Level = level
	raised.AptStrengthEx, raised.AptAgilityEx, raised.AptStaminaEx = points, points, points
	raised.AptIntelligenceEx, raised.AptEnergyEx = points, points
	raised.RecalculateStats()
	return raised
}
