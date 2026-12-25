// Health of the ordinary monsters of the maps. The data gives a creature its stamina and "life", a share of
// 10000: 3500 for nearly all. The level counts as it does for a pet of the same kind, one point of every stat a
// level, and life takes its share of that. The first Go server multiplied by level x level x level / 1000, a rule
// of its own that gave 21,000 HP at level 60 and 270,000 at level 100. That a
// monster grows as a pet does is a reading of the data, not a rule found in a source. Other stats stay, and no
// monster gets more than it had. Bosses, quest fights, towers and mazes keep their numbers.
package combat

import (
	"mcgame-server/internal/domain/stats"
	"mcgame-server/internal/gamedata/models"
)

func WildCreatureStats(creature *models.CreatureTemplate, level, bossFlag int) NPCTemplateData {
	template := CalculateCreatureStats(creature, level)
	template.BossFlag = bossFlag
	if bossFlag == 0 {
		template.Life = min(template.Life, wildLife(creature, level))
	}
	return template
}

func wildLife(creature *models.CreatureTemplate, level int) int {
	grown := stats.BuildBaseStats(stats.Profile{
		SeedHP:      creatureSeedHP,
		GrowthScale: max(1.0, creature.GrowBase),
		Stamina:     creature.AttStamina + float64(max(0, level-1)),
		AptStamina:  creature.AptStamina,
	})
	return stats.ApplyLifePercent(grown.MaxHP, creature.Life)
}
