// Places of the people who stand somewhere else each time they appear.
package npcplan

import "sync"

var places sync.Map

func Move(id, x, y int) { places.Store(id, [2]int{x, y}) }

func Place(id int) (int, int, bool) {
	found, moved := places.Load(id)
	if !moved {
		return 0, 0, false
	}
	spot := found.([2]int)
	return spot[0], spot[1], true
}
