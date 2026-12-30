// Places of the people who stand somewhere else each time they appear, and who is gone for a while.
package npcplan

import "sync"

var places, away sync.Map

func Move(id, x, y int) { places.Store(id, [2]int{x, y}) }

func Unmove(id int) { places.Delete(id) }

func Place(id int) (int, int, bool) {
	found, moved := places.Load(id)
	if !moved {
		return 0, 0, false
	}
	spot := found.([2]int)
	return spot[0], spot[1], true
}

func SetAway(id int, gone bool) {
	if gone {
		away.Store(id, true)
		return
	}
	away.Delete(id)
}

func isAway(id int) bool {
	_, gone := away.Load(id)
	return gone
}
