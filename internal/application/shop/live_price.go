// The price a slot costs right now, for the client to show and to send back with a purchase. The kinds are
// those of client-web/src/game/shop.ts: -1 silver, -2 gold, above zero a special currency of the character.
// A purchase that carries the price it showed is refused when the price has changed since; one without a
// price, as the older clients send, is charged what the slot costs. VIP slots have their own list.
package shop

import (
	"errors"
	"slices"

	"mcgame-server/internal/gamedata/models"
)

const (
	PriceSilver = -1
	PriceGold   = -2
	equipment   = 19
)

var ErrPriceChanged = errors.New("giá vừa thay đổi, hãy xem lại giá mới")

type Price struct {
	Kind   int
	Amount int64
}

type LivePrices struct {
	Goods  map[int64][]Price
	Closed []int64
}

func (s *shopService) LivePricesOf(shopID int) LivePrices {
	if s.gameDataRec == nil || shopID == vipShopSID {
		return LivePrices{}
	}
	slots := s.gameDataRec.GetShopSlotsBySid(shopID)
	ids := make([]int, 0, len(slots))
	for _, slot := range slots {
		ids = append(ids, int(slot.ID))
	}
	return s.LivePrices(ids)
}

func (s *shopService) LivePrices(slotIDs []int) LivePrices {
	found := LivePrices{Goods: make(map[int64][]Price, len(slotIDs))}
	for _, id := range slotIDs {
		slot, err := s.resolveSystemShopSlot(id)
		if err != nil {
			found.Closed = append(found.Closed, int64(id))
			continue
		}
		prices := s.priceOf(slot)
		if len(prices) == 0 {
			found.Closed = append(found.Closed, int64(id))
			continue
		}
		found.Goods[slot.ID] = prices
	}
	return found
}

func (s *shopService) priceOf(slot *models.ShopSlotTemplate) []Price {
	prices := make([]Price, 0, 2)
	add := func(kind int, amount float64) {
		if amount > 0 {
			prices = append(prices, Price{Kind: kind, Amount: int64(amount)})
		}
	}
	if slot.PType1 > 0 {
		add(int(slot.PType1), slot.PNum1)
	} else {
		gold, silver := slot.Gold, slot.Money
		if gold == 0 && silver == 0 && int(slot.Type) != equipment {
			if template := s.gameDataRec.GetItem(int(slot.ItemID)); template != nil {
				gold, silver = template.Gold, template.Price
			}
		}
		if gold > 0 {
			silver = 0
		}
		add(PriceGold, gold)
		add(PriceSilver, silver)
	}
	if slot.PType2 > 0 {
		add(int(slot.PType2), slot.PNum2)
	}
	return prices
}

func (s *shopService) checkShown(slot *models.ShopSlotTemplate, shown []Price) error {
	if shown == nil || slices.Equal(shown, s.priceOf(slot)) {
		return nil
	}
	return ErrPriceChanged
}
