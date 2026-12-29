// Health of the monsters of the maps, ordinary ones and strong ones (boss flag 2), the helpers of map bosses too. Bosses (flag 1),
// towers and mazes keep the older rule of level x level x level / 1000.
// Source: the list of wild bosses players of the original wrote down in January 2010, 22 names with level and
// health (http://www.lequ.com/mlxt/201001/486.html, the same at forum.gamer.com.tw/Co.php?bsn=17359&sn=1448), and
// the guide of the tree hole of December 2010, which gives its two strong monsters 9000 and 11000 and its boss
// 100000 at any level (http://www.lequ.com/mlxt/201012/9994.html).
// publishedLife holds those that are surely the same creature. For all others the stamina, its talent and "life"
// of the data are multiplied by 0.4 for each level: up to level 65 most of the list lies within a factor of
// two of that. No list of ordinary monsters was found, so for them the rule is a reading.
// From strongFloorFrom up a strong monster never has less than strongFloorScale x level ^ strongFloorPower, whatever its
// stamina: many helpers of bosses have a stamina of 10 in the data, which gave them 5000 HP at level 160. This is derived, not
// an original number: the bosses of the list of 2010 follow about 66 x level ^ 1.574, and the two strong monsters of the tree
// hole have about half of that. The list ends at level 85. A strongFloorScale of 0 takes the rule back.
// mapBossLife is the same list of 2010 by the creature of the boss troop (NPC 706 to 719), levels 5 to 45. The boss has exactly
// the number of the list. Its helpers are the same creature with flag 2: they follow the rule of strong monsters, never above
// their boss. Bosses above level 50 still have the older rule until Phan gives his table of health.
package combat

import (
	"math"

	"mcgame-server/internal/domain/stats"
	"mcgame-server/internal/gamedata/models"
)

const (
	mapBossFlag         = 1
	strongMonsterFlag   = 2
	wildGrowthPerLevel  = 0.4
	wildGrowthAtLowest  = 1.0
	treeHoleBossID      = 344
	treeHoleBossMapFlag = 1
	strongFloorFrom     = 80
	strongFloorScale    = 33.05
	strongFloorPower    = 1.5744
)

var publishedLife = map[int]int{
	181: 1484, 202: 2686, 203: 3874, 184: 6442, 200: 4953, 187: 7435, 185: 9614, 189: 14689, 193: 12275,
	194: 21421, 195: 23935, 196: 38462, 270: 58600, 294: 66000, 340: 11000, 341: 9000, treeHoleBossID: 100000,
}

var mapBossLife = map[int]int{
	348: 1484, 349: 2686, 350: 3874, 351: 6442, 352: 4953, 355: 7435, 353: 9614, 354: 14689, 356: 12275, 358: 19835,
	359: 32435, 361: 21421, 357: 23935, 360: 38462,
}

func WildCreatureStats(creature *models.CreatureTemplate, level, bossFlag int) NPCTemplateData {
	template := CalculateCreatureStats(creature, level)
	template.BossFlag = bossFlag
	bossLife, isListedBoss := mapBossLife[int(creature.ID)]
	if isListedBoss && bossFlag == mapBossFlag {
		template.Life = bossLife
		return template
	}
	isTreeHoleBoss := int(creature.ID) == treeHoleBossID && bossFlag == treeHoleBossMapFlag
	if bossFlag != 0 && bossFlag != strongMonsterFlag && !isTreeHoleBoss {
		return template
	}
	life, mana := wildPools(creature, level)
	template.MaxMP = min(template.MaxMP, mana)
	if published, ok := publishedLife[int(creature.ID)]; ok {
		template.Life = published
		return template
	}
	template.Life = min(template.Life, life)
	if bossFlag == strongMonsterFlag {
		template.Life = max(template.Life, strongFloor(level))
	}
	if isListedBoss {
		template.Life = min(template.Life, bossLife)
	}
	return template
}

func strongFloor(level int) int {
	if level < strongFloorFrom {
		return 0
	}
	return int(strongFloorScale * math.Pow(float64(level), strongFloorPower))
}

func wildPools(creature *models.CreatureTemplate, level int) (life, mana int) {
	base := stats.BuildBaseStats(stats.Profile{
		SeedHP:          creatureSeedHP,
		SeedMP:          creatureSeedMP,
		GrowthScale:     max(1.0, creature.GrowBase),
		Stamina:         creature.AttStamina,
		AptStamina:      creature.AptStamina,
		Intelligence:    creature.AttIntelligence,
		AptIntelligence: creature.AptIntelligence,
		Energy:          creature.AttEnergy,
		AptEnergy:       creature.AptEnergy,
	})
	growth := max(wildGrowthAtLowest, wildGrowthPerLevel*float64(level))
	return stats.ApplyLifePercent(int(float64(base.MaxHP)*growth), creature.Life), int(float64(base.MaxMP) * growth)
}
