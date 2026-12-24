// Open-sourced by BaoLT

// The twenty floors of "Ảo Cảnh Tầm Bảo": what stands on them and where. Places come from the battle places
// of the map table. How many monsters and chests a floor has and how soon they return is not in the game
// data and is set here.
package mirage

import (
	"strconv"
	"strings"
	"time"
)

const (
	Floors     = 20
	firstMap   = 538
	Imp        = 2072
	Guard      = 2073
	Elite      = 2074
	Bronze     = 2076
	Silver     = 2077
	Gold       = 2078
	Mystery    = 2079
	firstThing = 820000
	firstGate  = 830000
	floorIDs   = 100
	returnTime = time.Minute
	chestTime  = 5 * time.Minute
)

var floorPlan = []int{Imp, Imp, Imp, Imp, Guard, Guard, Elite, Bronze, Silver, Mystery}

const goldEvery = 4

type Thing struct {
	ID   int
	NPC  int
	X, Y int
	busy bool
	back time.Time
}

func (t *Thing) stands() bool { return t.back.IsZero() }

func (t *Thing) Chest() bool { return t.NPC >= Bronze }

type floor struct {
	spots  [][2]int
	gate   [2]int
	things []*Thing
}

func MapOf(floor int) int { return firstMap + floor - 1 }

func FloorOf(mapID int) int {
	if number := mapID - firstMap + 1; number >= 1 && number <= Floors {
		return number
	}
	return 0
}

func ParseSpots(text string) [][2]int {
	spots := [][2]int{}
	for _, pair := range strings.Split(text, "|") {
		x, y, ok := strings.Cut(pair, ",")
		left, errX := strconv.Atoi(strings.TrimSpace(x))
		top, errY := strconv.Atoi(strings.TrimSpace(y))
		if ok && errX == nil && errY == nil {
			spots = append(spots, [2]int{left, top})
		}
	}
	return spots
}

func (e *Event) build(number int) *floor {
	built := &floor{spots: e.spots(MapOf(number))}
	if len(built.spots) == 0 {
		return built
	}
	order := e.shuffle(len(built.spots))
	built.gate = built.spots[order[0]]
	plan := floorPlan
	if number%goldEvery == 0 {
		plan = append(append([]int{}, floorPlan...), Gold)
	}
	for i, npc := range plan {
		if i+1 >= len(order) {
			break
		}
		spot := built.spots[order[i+1]]
		built.things = append(built.things, &Thing{ID: firstThing + number*floorIDs + i, NPC: npc, X: spot[0], Y: spot[1]})
	}
	return built
}

func (e *Event) shuffle(count int) []int {
	order := make([]int, count)
	for i := range order {
		order[i] = i
	}
	for i := count - 1; i > 0; i-- {
		j := e.random(i + 1)
		order[i], order[j] = order[j], order[i]
	}
	return order
}

func (f *floor) freeSpot(random func(int) int) [2]int {
	taken := map[[2]int]bool{f.gate: true}
	for _, thing := range f.things {
		if thing.stands() {
			taken[[2]int{thing.X, thing.Y}] = true
		}
	}
	free := [][2]int{}
	for _, spot := range f.spots {
		if !taken[spot] {
			free = append(free, spot)
		}
	}
	if len(free) == 0 {
		return f.spots[random(len(f.spots))]
	}
	return free[random(len(free))]
}
