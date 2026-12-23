// Rules for putting an item into a slot. Each kind of equipment has one slot, numbered by the
// position in its template; level and profession come from the template too. Items go in and out of
// worn slots only through EquipItem and UnequipItem, which keep skills and stats in step.
package item

import (
	"context"
	"slices"

	"mcgame-server/internal/domain/item"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	lastWearPosition = 22
	lastTempBagIndex = 299
)

func (s *Service) wearSlot(ctx context.Context, charID int64, it *item.Item) (item.EquipSlot, error) {
	if s.gameDataRec == nil {
		return 0, pkgerrors.ErrCannotEquip
	}
	template := s.gameDataRec.GetEquipment(it.TemplateID)
	if template == nil || template.Position < 1 || template.Position > lastWearPosition {
		return 0, pkgerrors.ErrCannotEquip
	}
	slot := item.EquipSlot(int(template.Position) - 1)
	if s.charRepo == nil {
		return slot, nil
	}
	char, err := s.charRepo.FindByID(ctx, charID)
	if err != nil {
		return 0, err
	}
	if char.Level < int(template.ReqLevel) {
		return 0, pkgerrors.ErrInsufficientLevel
	}
	if classes := template.ParsePipeDelimitedInts(template.ReqClass); len(classes) > 0 && !slices.Contains(classes, char.ClassID) {
		return 0, pkgerrors.ErrCannotEquip
	}
	return slot, nil
}

func isWornSlot(slotType item.SlotType) bool {
	return slotType == item.SlotTypeEquipped || slotType == item.SlotTypePetEquipped
}

func (s *Service) checkMoveSlots(ctx context.Context, it *item.Item, toSlotType item.SlotType, toSlotIndex int) error {
	if isWornSlot(it.SlotType) || isWornSlot(toSlotType) || toSlotIndex < 0 {
		return pkgerrors.ErrInvalidSlot
	}
	limit := s.getMaxSlots(ctx, it.CharacterID, toSlotType)
	if toSlotType == item.SlotTypeTempBag {
		limit = lastTempBagIndex + 1
	}
	if toSlotIndex >= limit {
		return pkgerrors.ErrInvalidSlot
	}
	return nil
}
