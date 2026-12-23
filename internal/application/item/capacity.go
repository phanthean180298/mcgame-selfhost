// Capacity check used before adding items, so a grant is stored whole or refused whole.
package item

import (
	"context"

	"mcgame-server/internal/domain/item"
	pkgerrors "mcgame-server/pkg/errors"
)

type stackRequest struct {
	templateID int
	itemType   item.ItemType
	count      int
	isBound    bool
	colorCode  int
	slotType   item.SlotType
}

func (s *Service) EnsureBagRoom(ctx context.Context, charID int64, templateID int, itemType item.ItemType, count int, isBound bool, colorCode int) error {
	return s.ensureRoom(ctx, charID, stackRequest{
		templateID: templateID,
		itemType:   itemType,
		count:      count,
		isBound:    isBound,
		colorCode:  s.resolveItemColorCode(templateID, itemType, colorCode),
		slotType:   item.SlotTypeBag,
	}, s.maxStackSize(templateID, itemType))
}

func (s *Service) maxStackSize(templateID int, itemType item.ItemType) int {
	if s.gameDataRec == nil {
		return 1
	}
	maxStack := 1
	if itemType == item.ItemTypeEquipment {
		if eq := s.gameDataRec.GetEquipment(templateID); eq != nil && eq.SingleFlag <= 0 {
			maxStack = int(eq.StackMax)
		}
	} else if tpl := s.gameDataRec.GetItem(templateID); tpl != nil && tpl.SingleFlag <= 0 {
		maxStack = int(tpl.StackMax)
	}
	return max(maxStack, 1)
}

func (s *Service) ensureRoom(ctx context.Context, charID int64, req stackRequest, maxStack int) error {
	if req.count < 0 {
		return pkgerrors.ErrInvalidInput
	}
	stored, err := s.itemRepo.FindByCharacterAndSlotType(ctx, charID, req.slotType)
	if err != nil {
		return err
	}

	maxSlots := s.getMaxSlots(ctx, charID, req.slotType)
	used := make(map[int]bool, len(stored))
	space := 0
	for _, it := range stored {
		if it.SlotIndex >= 0 && it.SlotIndex < maxSlots {
			used[it.SlotIndex] = true
		}
		if it.TemplateID == req.templateID && it.IsBound == req.isBound && it.ColorCode == req.colorCode && it.StackCount < maxStack {
			space += maxStack - it.StackCount
		}
	}

	needed := req.count - space
	if needed > 0 && (needed+maxStack-1)/maxStack > maxSlots-len(used) {
		return pkgerrors.ErrInventoryFull
	}
	return nil
}
