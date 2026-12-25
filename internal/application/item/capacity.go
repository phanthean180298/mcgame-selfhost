// Capacity check used before adding items, so a grant is stored whole or refused whole. EnsureBagRoomForAll looks at
// several grants together and counts the places that items handed over first will leave free.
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

type BagGrant struct {
	TemplateID int
	ItemType   item.ItemType
	Count      int
	IsBound    bool
	ColorCode  int
}

type CarriedUse struct {
	TemplateID int
	Count      int
	TableType  int
	ColorCode  int
}

type heldStack struct {
	templateID int
	isBound    bool
	colorCode  int
	count      int
}

func (s *Service) EnsureBagRoomForAll(ctx context.Context, charID int64, leaving []CarriedUse, arriving []BagGrant) error {
	stacks, free, err := s.bagAfter(ctx, charID, leaving)
	if err != nil {
		return err
	}
	for _, grant := range arriving {
		grant.ColorCode = s.resolveItemColorCode(grant.TemplateID, grant.ItemType, grant.ColorCode)
		maxStack := s.maxStackSize(grant.TemplateID, grant.ItemType)
		left := grant.Count
		for i := range stacks {
			if left <= 0 {
				break
			}
			if !stacks[i].takes(grant) || stacks[i].count >= maxStack {
				continue
			}
			added := min(left, maxStack-stacks[i].count)
			stacks[i].count += added
			left -= added
		}
		for ; left > 0; left -= maxStack {
			if free <= 0 {
				return pkgerrors.ErrInventoryFull
			}
			free--
			stacks = append(stacks, heldStack{grant.TemplateID, grant.IsBound, grant.ColorCode, min(left, maxStack)})
		}
	}
	return nil
}

func (b heldStack) takes(grant BagGrant) bool {
	return b.templateID == grant.TemplateID && b.isBound == grant.IsBound && b.colorCode == grant.ColorCode
}

func (s *Service) bagAfter(ctx context.Context, charID int64, leaving []CarriedUse) ([]heldStack, int, error) {
	taken := make(map[int64]int)
	for _, use := range leaving {
		carried, err := s.findCarriedItemsByTemplate(ctx, charID, use.TemplateID, use.TableType, use.ColorCode)
		if err != nil {
			return nil, 0, err
		}
		left := use.Count
		for _, it := range carried {
			gone := min(left, it.StackCount-taken[it.ID])
			taken[it.ID] += gone
			left -= gone
		}
	}

	stored, err := s.itemRepo.FindByCharacterAndSlotType(ctx, charID, item.SlotTypeBag)
	if err != nil {
		return nil, 0, err
	}
	free := s.getMaxSlots(ctx, charID, item.SlotTypeBag)
	stacks := make([]heldStack, 0, len(stored))
	for _, it := range stored {
		if count := it.StackCount - taken[it.ID]; count > 0 || taken[it.ID] == 0 {
			free--
			stacks = append(stacks, heldStack{it.TemplateID, it.IsBound, it.ColorCode, count})
		}
	}
	return stacks, free, nil
}
