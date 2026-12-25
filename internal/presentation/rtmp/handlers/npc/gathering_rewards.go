// What each fish pool and herb gives. Levels follow item_level of item types 610 (fish) and 612
// (herbs) in the original data. The data has no drop rates, so items of one level are equally likely.
// The wild mushroom gives the item of the same name.
package npc

import (
	"math/rand/v2"

	"mcgame-server/internal/gamedata/models"
)

var fishByLevel = [][]int{
	{2361, 2362}, {2363, 2364}, {2365, 2366}, {2367, 2368}, {2369, 2370},
	{2588, 2589}, {2591, 2592}, {2594, 2595, 2596}, {2597, 2598, 2599}, {2600, 2601, 2602},
}

var herbByLevel = [][]int{
	{2491, 2492}, {2493, 2494}, {2495, 2496}, {2497, 2498}, {2499, 2500},
	{2603, 2604}, {2605, 2606}, {2607, 2608}, {2609, 2610}, {2611, 2612},
}

var namedProducts = map[int]int{1042: 2015}

var namedHerbs = map[int]int{1256: 2691, 1270: 2806}

func fishingRewardTemplateIDForNPC(npc *models.NpcTemplate) int {
	return pickByLevel(fishByLevel, npc)
}

func herbRewardTemplateIDForNPC(npc *models.NpcTemplate) int {
	if npc != nil {
		if itemID, ok := namedHerbs[npc.GetID()]; ok {
			return itemID
		}
	}
	return pickByLevel(herbByLevel, npc)
}

func pickByLevel(levels [][]int, npc *models.NpcTemplate) int {
	level := 1
	if npc != nil {
		level = min(max(int(npc.Lv), 1), len(levels))
	}
	items := levels[level-1]
	return items[rand.IntN(len(items))]
}
