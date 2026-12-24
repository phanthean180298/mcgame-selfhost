// Open-sourced by BaoLT

// The monsters of the carve space. The client has no list of them, so the maze monsters stand in, with
// the stats every monster of their level has.
package main

import (
	apppet "mcgame-server/internal/application/pet"

	appcombat "mcgame-server/internal/application/combat"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata"
)

var floorMonsterIDs = []int{1389, 1390, 1391, 1390, 1392}

func floorMonster(data *gamedata.Manager) apppet.PPVEMonster {
	return func(level, place int) *domainpet.Pet {
		creature := data.GetCreature(floorMonsterIDs[place%len(floorMonsterIDs)])
		if creature == nil {
			return nil
		}
		stats := appcombat.CalculateCreatureStats(creature, level)
		return &domainpet.Pet{Name: stats.Name, Level: level, MaxHP: stats.Life, Property: map[string]interface{}{
			"_permille_v2":  true,
			"finalAttack":   float64(stats.Attack),
			"finalDefence":  float64(stats.Defense),
			"finalMAttack":  float64(stats.MagicAttack),
			"finalMDefence": float64(stats.MagicDefense),
			"finalSpeed":    float64(stats.Speed),
			"finalHit":      float64(stats.Hit),
			"finalDodge":    float64(stats.Dodge),
			"finalCritical": float64(stats.Critical),
		}}
	}
}
