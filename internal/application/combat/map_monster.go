// The monsters that live on a map. Their level is the level the row of data_tbl_map_creature gives, whoever meets
// them: Phan, 30 December 2026. Before that, as in the old source, one more than five levels above the player was
// weakened to the level of the player plus five; the original names no such rule. A row without a level takes the
// level of the creature, then that of the map. FixedLevel keeps NormalizeEncounterTemplateForPlayer away from them.
// Quests, trials, mazes and other fights still have the old limit.
package combat

import "mcgame-server/internal/gamedata/models"

const levelWithoutData = 10

func MapMonster(creature *models.CreatureTemplate, row *models.MapCreatureTemplate, place *models.MapTemplate) NPCTemplateData {
	monster := WildCreatureStats(creature, mapMonsterLevel(creature, row, place), int(row.BossFlag))
	monster.Exp, monster.ExpMulti = int(row.Exp), row.ExpMulti
	monster.WithCloud = int(row.WithCloud)
	monster.FixedLevel = true
	return monster
}

func mapMonsterLevel(creature *models.CreatureTemplate, row *models.MapCreatureTemplate, place *models.MapTemplate) int {
	known := []int{int(row.Level), int(creature.UseLv)}
	if place != nil {
		known = append(known, int(place.Level), int(place.Lv))
	}
	for _, level := range known {
		if level > 0 {
			return level
		}
	}
	return levelWithoutData
}
