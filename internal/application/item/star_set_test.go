package item

import (
	"testing"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
)

func TestStarSetFollowsTheLowestPiece(t *testing.T) {
	worn := func(lowest, pieces int) []*domainitem.Item {
		list := []*domainitem.Item{}
		for slot := range pieces {
			list = append(list, &domainitem.Item{SlotIndex: slot, StarLevel: 10})
		}
		list[0].StarLevel = lowest
		return append(list, &domainitem.Item{SlotIndex: 21, StarLevel: 0})
	}
	for _, tc := range []struct{ lowest, pieces, set, hp, attack int }{
		{7, makerSetRequiredSlots, 0, 0, 0},
		{8, makerSetRequiredSlots, 8, 10, 5},
		{9, makerSetRequiredSlots, 9, 20, 10},
		{10, makerSetRequiredSlots, 10, 30, 15},
		{10, makerSetRequiredSlots - 1, 0, 0, 0},
	} {
		set := starSetType(worn(tc.lowest, tc.pieces))
		hp, attack := character.StarSetBonuses(set)
		if set != tc.set || hp != tc.hp || attack != tc.attack {
			t.Errorf("lowest %d with %d pieces: set %d hp %d attack %d", tc.lowest, tc.pieces, set, hp, attack)
		}
	}
}
