// What stands in a dungeon beside its quest people: monsters to fight, gates to the next floor, things to pick up, things to
// touch and people who ask questions. The original placed most of them by programs that are lost, so they wait on an empty map
// in the data and are placed here. A thing that already stands in the data keeps its own number and is not shown again.
//   - Fight: open while a quest of the walk still hunts one of its troop. Behind names a creature that must be hunted first.
//   - Gate: opens when the quest After is done in this walk. Without After it is always open.
//   - Door: one of several gates, only one leads on. Which one depends on the hour the walk began, so a group shares it.
//   - Gift: gives one Item, once in a walk, while a quest still asks for it.
//   - Touch: counts one for the goal of kind 5 with the number of its NPC, once in a walk.
//   - Examiner: a right answer gives one Item while a quest still asks for it.
package dungeon

import (
	"slices"
	"time"
)

type Kind int

const (
	Fight Kind = iota + 1
	Gate
	Door
	Gift
	Touch
	Examiner
)

const (
	firstThing     = 780000
	thingsPerGroup = 100
)

type spot struct{ X, Y int }

type Thing struct {
	ID, NPC   int
	Kind      Kind
	Map, X, Y int
	Name      string
	To        int
	After     int
	Behind    int
	Item      int
	Done      string
	Talks     bool
}

func (t Thing) InData() bool { return t.ID == t.NPC }

func at(mapID int, spots []spot, each Thing) []Thing {
	placed := make([]Thing, len(spots))
	for i, where := range spots {
		placed[i] = each
		placed[i].Map, placed[i].X, placed[i].Y = mapID, where.X, where.Y
	}
	return placed
}

func standing(kind Kind, people []int, each Thing) []Thing {
	list := make([]Thing, len(people))
	for i, npc := range people {
		list[i] = each
		list[i].ID, list[i].NPC, list[i].Kind = npc, npc, kind
	}
	return list
}

func (p Plan) Things() []Thing {
	things := standing(Fight, p.Bosses, Thing{Talks: p.BossesTalk})
	for i, thing := range slices.Concat(p.Placed...) {
		if thing.ID == 0 {
			thing.ID = firstThing + p.Group*thingsPerGroup + i
		}
		things = append(things, thing)
	}
	return things
}

type found struct {
	plan  Plan
	thing Thing
}

var thingsByID = func() map[int]found {
	all := map[int]found{}
	for _, plan := range plans {
		for _, thing := range plan.Things() {
			all[thing.ID] = found{plan, thing}
		}
	}
	return all
}()

func ThingOf(id int) (Plan, Thing, bool) {
	hit, ok := thingsByID[id]
	return hit.plan, hit.thing, ok
}

func (p Plan) RightDoor(began time.Time) int {
	doors := make([]int, 0, 5)
	for _, thing := range p.Things() {
		if thing.Kind == Door {
			doors = append(doors, thing.ID)
		}
	}
	if len(doors) == 0 {
		return 0
	}
	return doors[int(began.Unix()/int64(time.Hour/time.Second))%len(doors)]
}
