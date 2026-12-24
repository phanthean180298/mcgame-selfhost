// Open-sourced by BaoLT

// The charms that monsters of the event drop. Their effects are the item and buff texts; a charm works on
// the floors only and until the event ends.
package mirage

import "slices"

const (
	ExpCharm    = 4620
	LureCharm   = 4621
	PowerCharm  = 4622
	HealthCharm = 4623
	JumpCharm   = 4624
)

func IsCharm(itemID int) bool { return itemID >= ExpCharm && itemID <= JumpCharm }

func (e *Event) Racing(id int64) error {
	e.mu.Lock()
	defer e.mu.Unlock()
	_, _, err := e.racing(id)
	return err
}

func (e *Event) Companions(id int64, team []int64) []int64 {
	e.mu.Lock()
	defer e.mu.Unlock()
	list := []int64{id}
	for _, other := range team {
		if other != id && e.runners[other] != nil {
			list = append(list, other)
		}
	}
	return list
}

func (e *Event) Double(id int64) {
	e.mu.Lock()
	defer e.mu.Unlock()
	if one := e.runners[id]; one != nil {
		one.double = true
	}
}

func (e *Event) Doubled(id int64) bool {
	e.mu.Lock()
	defer e.mu.Unlock()
	one := e.runners[id]
	return one != nil && one.double
}

func (e *Event) Jump(ids []int64) (mapID int) {
	e.mu.Lock()
	defer e.mu.Unlock()
	number := 1 + e.random(charmFloors)
	for _, id := range ids {
		if one := e.runners[id]; one != nil {
			one.floor = number
		}
	}
	return MapOf(number)
}

func (e *Event) Rivals(id int64, team []int64) []int64 {
	e.mu.Lock()
	defer e.mu.Unlock()
	one := e.runners[id]
	if one == nil {
		return nil
	}
	rivals := slices.DeleteFunc(e.onFloor(one.floor), func(other int64) bool {
		return other == id || slices.Contains(team, other)
	})
	for i, at := range e.shuffle(len(rivals)) {
		if at < i {
			rivals[i], rivals[at] = rivals[at], rivals[i]
		}
	}
	return rivals
}
