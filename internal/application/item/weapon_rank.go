// New main magic weapons. The quality a shop, gift or quest gives with one is its rank (Vòng 1 to 7), not the 1 to 25
// quality of other gear: it sets the share of the template numbers the weapon starts with.
package item

import (
	"context"
	"math"
	"math/rand"

	"mcgame-server/internal/domain/item"
	domainmw "mcgame-server/internal/domain/magicweapon"
	"mcgame-server/internal/gamedata/models"
)

const qualityPerColor = 5

func (s *Service) rankWeapon(ctx context.Context, it *item.Item, tpl *models.EquiptTemplateTemplate, rank int) (*item.Item, error) {
	if rank <= 0 || !domainmw.IsMainTemplate(tpl) {
		return it, nil
	}
	domainmw.SetRank(it, tpl, rank, rand.Float64)
	if err := s.itemRepo.Update(ctx, it); err != nil {
		return nil, err
	}
	return it, nil
}

func (s *Service) AddBoughtItem(ctx context.Context, charID int64, templateID int, itemType item.ItemType, count int, isBound bool, quality float64) (*item.Item, error) {
	rank := int(math.Ceil(quality))
	color := item.ColorFromQuality(rank)
	if itemType == item.ItemTypeEquipment {
		color = item.EquipmentColorCodeFromQuality(rank)
	}
	if itemType != item.ItemTypeEquipment || rank <= 0 {
		return s.AddItemWithBindAndColor(ctx, charID, templateID, itemType, count, isBound, color)
	}
	if err := s.EnsureBagRoom(ctx, charID, templateID, itemType, count, isBound, color); err != nil {
		return nil, err
	}
	var last *item.Item
	for range count {
		added, err := s.AddItemWithBindAndColor(ctx, charID, templateID, itemType, 1, isBound, color)
		if err != nil {
			return nil, err
		}
		if last, err = s.UpdateEquipmentQuality(ctx, added.ID, rank); err != nil {
			return nil, err
		}
	}
	return last, nil
}
