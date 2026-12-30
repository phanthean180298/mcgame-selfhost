// The monsters that live on a map. Their level is the level the row of data_tbl_map_creature gives, whoever meets
// them: Phan, 30 December 2026. Before that, as in the old source, one more than five levels above the player was
// weakened to the level of the player plus five; the original names no such rule. A row without a level takes the
// level of the creature, then that of the map. FixedLevel keeps NormalizeEncounterTemplateForPlayer away from them.
// A map with a multiplier of experience above 1 (the floors of Mật Đạo: 2, 2 and 2.5) pays that many times the
// experience of a monster. Quests, trials, mazes and other fights still have the old limit.
package combat

import (
	domcombat "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/gamedata/models"
)

const levelWithoutData = 10

func MapMonster(creature *models.CreatureTemplate, row *models.MapCreatureTemplate, place *models.MapTemplate) NPCTemplateData {
	monster := WildCreatureStats(creature, mapMonsterLevel(creature, row, place), int(row.BossFlag))
	monster.Exp, monster.ExpMulti = int(row.Exp), row.ExpMulti
	if place != nil && place.ExpMulti > 1 {
		monster.Exp, monster.ExpMulti = monsterExp(monster), max(row.ExpMulti, 1)*place.ExpMulti
	}
	monster.WithCloud = int(row.WithCloud)
	monster.FixedLevel = true
	return monster
}

func monsterExp(monster NPCTemplateData) int {
	if monster.Exp > 0 {
		return monster.Exp
	}
	return monster.Level * domcombat.ExpPerLevel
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
