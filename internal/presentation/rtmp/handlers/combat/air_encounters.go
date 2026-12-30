// Who can be met at random. battle_mode 2 in data_tbl_map_creature marks the monsters of the air: somebody who
// flies meets only those, and nobody at all over a map with air_safe 1, where the original client does not even
// ask. Somebody on foot meets only the monsters of the ground, so on the four maps held by monsters of the air
// (55, 71, 88 and 516) nobody attacks a walker.
package combat

import "mcgame-server/internal/gamedata/models"

const airBattleMode = 2

func creaturesInReach(place *models.MapTemplate, all []*models.MapCreatureTemplate, isFlying bool) []*models.MapCreatureTemplate {
	if isFlying && place != nil && place.AirSafe == 1 {
		return nil
	}
	reached := make([]*models.MapCreatureTemplate, 0, len(all))
	for _, creature := range all {
		if creature.BossFlag != 0 || isFlying != (creature.BattleMode == airBattleMode) {
			continue
		}
		reached = append(reached, creature)
	}
	return reached
}
