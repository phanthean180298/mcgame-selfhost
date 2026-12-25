// Wear on gathering tools: the worn tool of one kind, and saving its durability after a use.
package item

import (
	"context"
	"slices"

	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
)

func (s *Service) WornTool(ctx context.Context, charID int64, equipTypes ...int) (*item.Item, *models.EquiptTemplateTemplate, error) {
	worn, err := s.GetEquipment(ctx, charID)
	if err != nil {
		return nil, nil, err
	}
	for _, it := range worn {
		if it == nil || it.SlotType != item.SlotTypeEquipped {
			continue
		}
		if template := s.GetEquipmentTemplate(it.TemplateID); template != nil && slices.Contains(equipTypes, int(template.Type)) {
			return it, template, nil
		}
	}
	return nil, nil, nil
}

func (s *Service) WearTool(ctx context.Context, tool *item.Item, tenths int) (*item.Item, error) {
	worn := tool.WornBy(tenths)
	if err := s.itemRepo.Update(ctx, worn); err != nil {
		return nil, err
	}
	return worn, nil
}
