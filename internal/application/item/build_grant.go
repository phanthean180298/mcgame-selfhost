// Builds the stacks of a gift without storing them; the caller stores them in its own transaction.
package item

import (
	"context"
	"fmt"

	"mcgame-server/internal/domain/item"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

func (s *Service) BuildGrantItems(templateID int, itemType item.ItemType, count int, isBound bool) ([]*item.Item, error) {
	if s.gameDataRec == nil || templateID <= 0 || count <= 0 {
		return nil, pkgerrors.ErrInvalidInput
	}
	isEquipment := itemType == item.ItemTypeEquipment
	equipment := s.gameDataRec.GetEquipment(templateID)
	template := s.gameDataRec.GetItem(templateID)
	if (isEquipment && equipment == nil) || (!isEquipment && template == nil) {
		return nil, fmt.Errorf("item %d: %w", templateID, pkgerrors.ErrItemNotFound)
	}
	if !isEquipment && item.IsUnfinished(templateID, int(template.Type)) {
		return nil, fmt.Errorf("item %d belongs to a closed feature: %w", templateID, pkgerrors.ErrInvalidInput)
	}

	maxStack := s.maxStackSize(templateID, itemType)
	color := s.resolveItemColorCode(templateID, itemType, 0)
	stacks := make([]*item.Item, 0, (count+maxStack-1)/maxStack)
	for left := count; left > 0; left -= maxStack {
		stack := item.NewItem(0, templateID, itemType, item.SlotTypeBag, 0)
		stack.StackCount = min(left, maxStack)
		stack.IsBound = isBound
		stack.ColorCode = color
		if isEquipment {
			s.populateEquipmentProperties(stack, equipment)
		}
		stacks = append(stacks, stack)
	}
	return stacks, nil
}

func (s *Service) OnItemsGranted(ctx context.Context, charID int64, items []*item.Item) {
	if s.questService == nil {
		return
	}
	for _, it := range items {
		if _, err := s.questService.OnItemCollected(ctx, charID, it.TemplateID, it.StackCount); err != nil {
			s.logger.Warn("Quest progress not updated after a gift", zap.Int64("character_id", charID), zap.Error(err))
		}
	}
}
