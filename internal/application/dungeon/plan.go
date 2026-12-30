// The dungeons a player walks through by hand. Everything here is read from the original game data: the person at
// the gate, the thing that opens it, the lowest level, the maps, the chain of quests and the people whose troop is
// fought. Group is the number of the dungeon in the sweep, because runs by hand and sweeps share one daily count.
// Side holds quests that are not in the chain. BossesTalk: the bosses that stand in the data give quests themselves.
// Two things are not in the data and are chosen:
//   - All parties of a channel share the maps. The original made a copy for each party; quests, fights and prizes
//     belong to the player here, so nothing is taken from another party.
//   - A run stays open for 24 hours, as long as the thing that opens it lasts (its t is 1440 minutes).
package dungeon

import (
	"slices"
	"time"
)

const RunTime = 24 * time.Hour

type Plan struct {
	Group    int
	Name     string
	Gate     int
	MinLevel int
	Maps     []int
	Quests   []int
	Side     []int
	Bosses   []int
	Placed   [][]Thing

	BossesTalk bool
}

var plans = []Plan{
	{
		Group: 2, Name: "Kho Báu Đại Mạc", Gate: 198, MinLevel: 60,
		Maps:   []int{500, 501, 502, 503, 504},
		Quests: []int{1457, 1458, 1459, 1460, 1461, 5418, 1462, 1463},
		Bosses: []int{684, 685, 686, 687, 688, 689},
	},
	illusionCave, fairyLand, flameAbyss, wolfCave, mosquitoes,
}

func (p Plan) Entrance() int { return p.Maps[0] }

func (p Plan) LastQuest() int { return p.Quests[len(p.Quests)-1] }

func (p Plan) Finished(done []int) bool { return slices.Contains(done, p.LastQuest()) }

func find(fits func(Plan) bool) (Plan, bool) {
	index := slices.IndexFunc(plans, fits)
	if index < 0 {
		return Plan{}, false
	}
	return plans[index], true
}

func AtGate(npc int) (Plan, bool) { return find(func(p Plan) bool { return p.Gate == npc }) }

func OnMap(mapID int) (Plan, bool) {
	return find(func(p Plan) bool { return slices.Contains(p.Maps, mapID) })
}

func (p Plan) AllQuests() []int { return slices.Concat(p.Quests, p.Side) }

func WithQuest(quest int) (Plan, bool) {
	return find(func(p Plan) bool { return slices.Contains(p.AllQuests(), quest) })
}

func Plans() []Plan { return slices.Clone(plans) }
