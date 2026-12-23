// Open-sourced by BaoLT

// Soul slots a pet opens by level, from the client's PET_SOUL_LEVEL table.
package pet

var soulSlotLevels = [...]int{80, 80, 80, 80, 80, 100, 120, 140}

func OpenSoulSlots(level int) int {
	open := 0
	for _, required := range soulSlotLevels {
		if level >= required {
			open++
		}
	}
	return open
}
