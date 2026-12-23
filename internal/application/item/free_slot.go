// The first empty slot of a bag or bank, within the slots the character has opened.
package item

import (
	"context"

	"mcgame-server/internal/domain/item"
	pkgerrors "mcgame-server/pkg/errors"
)

func (s *Service) FirstFreeSlot(ctx context.Context, charID int64, slotType item.SlotType) (int, error) {
	items, err := s.itemRepo.FindByCharacterAndSlotType(ctx, charID, slotType)
	if err != nil {
		return 0, err
	}
	used := make(map[int]bool, len(items))
	for _, it := range items {
		used[it.SlotIndex] = true
	}
	for index := range s.getMaxSlots(ctx, charID, slotType) {
		if !used[index] {
			return index, nil
		}
	}
	return 0, pkgerrors.ErrInventoryFull
}
