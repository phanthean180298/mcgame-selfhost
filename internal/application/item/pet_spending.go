// Items spent on a pet by template. A free pet gets free items as long as they cover the whole price, because one
// locked item locks it; a locked pet, or a price free items cannot cover, uses up locked items first.
package item

import (
	"context"
	"sort"

	"mcgame-server/internal/domain/item"
)

func OrderForPet(items []*item.Item, count int, petBound bool) []*item.Item {
	free := 0
	for _, it := range items {
		if !it.IsBound {
			free += it.StackCount
		}
	}
	lockedFirst := petBound || free < count
	ordered := append([]*item.Item(nil), items...)
	sort.SliceStable(ordered, func(i, j int) bool {
		return ordered[i].IsBound != ordered[j].IsBound && ordered[i].IsBound == lockedFirst
	})
	return ordered
}

func (s *Service) ConsumeCarriedItemsForPet(ctx context.Context, charID int64, templateID, count int, petBound bool) ([]InventoryChange, bool, error) {
	items, err := s.findCarriedItemsByTemplateID(ctx, charID, templateID)
	if err != nil {
		return nil, false, err
	}
	changes, err := s.consumeStacks(ctx, OrderForPet(items, count, petBound), count)
	lockedSpent := false
	for _, change := range changes {
		lockedSpent = lockedSpent || change.Item.IsBound
	}
	return changes, lockedSpent, err
}
