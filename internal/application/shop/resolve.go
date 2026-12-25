// Open-sourced by BaoLT

// Decides what a purchase request refers to. The client only ever sends TBL_SHOP_SLOT ids, so an id that is
// not a slot is refused: treating it as an item template id would sell items that no shop lists.
// Bonus points no longer buy anything, as the owner decided on 25 December 2026; the points a character has are kept.
// A closed slot is one the owner took off sale on the dashboard; a hidden one (st 5) is still sold, because some panels look it up.
package shop

import (
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"

	"fmt"
)

func (s *shopService) resolveSystemShopSlot(identifier int) (*models.ShopSlotTemplate, error) {
	if s.gameDataRec == nil {
		return nil, fmt.Errorf("game data manager not initialized")
	}

	slot := s.gameDataRec.GetShopSlot(identifier)
	if slot == nil || slot.Closed || int(slot.Sid) == vipShopSID || isSpecialPriceMissing(slot) || isPointPricedOnly(slot) {
		return nil, fmt.Errorf("shop slot %d: %w", identifier, ErrNotForSale)
	}
	if int(slot.Type) != 19 {
		if tpl := s.gameDataRec.GetItem(int(slot.ItemID)); tpl != nil && domainitem.IsUnfinished(int(tpl.ID), int(tpl.Type)) {
			return nil, fmt.Errorf("shop slot %d: %w", identifier, ErrFeatureClosed)
		}
	}
	return slot, nil
}

func isSpecialPriceMissing(slot *models.ShopSlotTemplate) bool {
	return slot.PType1 > 0 && slot.PNum1 <= 0 && slot.PNum2 <= 0
}

func isSpecialPriced(slot *models.ShopSlotTemplate) bool {
	return slot.PType1 > 0 || slot.PType2 > 0
}

func isGoldPriced(slot *models.ShopSlotTemplate) bool {
	return !isSpecialPriced(slot) && slot.Gold > 0
}

func isPointPricedOnly(slot *models.ShopSlotTemplate) bool {
	return !isSpecialPriced(slot) && slot.Point > 0 && slot.Gold <= 0 && slot.Money <= 0
}
