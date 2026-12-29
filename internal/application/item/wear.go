// Rules for putting an item into a slot. Each kind of equipment has one slot, numbered by the
// position in its template; level and profession come from the template too. Items go in and out of
// worn slots only through EquipItem and UnequipItem, which keep skills and stats in step.
// What is worn is bound from then on, and stays so when it is taken off.
// The item taken off goes to the place the new one came from, so a full bag does not stop the change.
package item

import (
	"context"
	"errors"
	"slices"

	"mcgame-server/internal/domain/item"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	lastWearPosition = 22
	lastTempBagIndex = 299
	swapParkingSlot  = -1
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

func (s *Service) swapWorn(ctx context.Context, it, worn *item.Item, equipSlot int) error {
	bagSlot := it.SlotIndex
	if worn == nil {
		return s.itemRepo.MoveItem(ctx, it.ID, item.SlotTypeEquipped, equipSlot)
	}
	if err := s.itemRepo.MoveItem(ctx, it.ID, item.SlotTypeBag, swapParkingSlot); err != nil {
		return err
	}
	if err := s.itemRepo.MoveItem(ctx, worn.ID, item.SlotTypeBag, bagSlot); err != nil {
		return errors.Join(err, s.itemRepo.MoveItem(ctx, it.ID, item.SlotTypeBag, bagSlot))
	}
	if err := s.itemRepo.MoveItem(ctx, it.ID, item.SlotTypeEquipped, equipSlot); err != nil {
		return errors.Join(err,
			s.itemRepo.MoveItem(ctx, worn.ID, item.SlotTypeEquipped, equipSlot),
			s.itemRepo.MoveItem(ctx, it.ID, item.SlotTypeBag, bagSlot))
	}
	worn.SlotType, worn.SlotIndex = item.SlotTypeBag, bagSlot
	return nil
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
	return s.FitsPage(it, toSlotType)
}

func timedEndOf(it *item.Item) int64 {
	if !it.IsTimed() {
		return 0
	}
	return it.TimedEnd().UnixMilli()
}
