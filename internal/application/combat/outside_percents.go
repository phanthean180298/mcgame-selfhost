// The percents a character or a pet brings into the fight on attack, magic attack, both defences and speed. The fight needs them to
// add its own percents to the same factor (stat_factor.go). Both sheets number these stats alike: 4 to 7 and 11.
package combat

import (
	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/stats"
)

var percentStats = map[int]stats.PropID{
	character.PropAttack:      stats.PropPhysAtk,
	character.PropMagicAttack: stats.PropMagAtk,
	character.PropDefense:     stats.PropPhysDef,
	character.PropMagicDef:    stats.PropMagDef,
	character.PropSpeed:       stats.PropSpeed,
}

func outsidePercents(percents map[int]float64) map[stats.PropID]float64 {
	outside := make(map[stats.PropID]float64, len(percentStats))
	for own, prop := range percentStats {
		if value := percents[own]; value != 0 {
			outside[prop] = value
		}
	}
	return outside
}
