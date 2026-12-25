// Selling a bag item to a shop. The price is the one the client shows: a quarter of the template
// price, or 1 for an item priced in gold, in bound silver when the item is bound. It never exceeds
// the cheapest silver price of any shop, or buying and selling again would create money.
package shop

import (
	"context"
	"errors"
	"math"

	"mcgame-server/internal/domain/grant"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
)

const (
	saleDivisor         = 4
	valuableColor       = 2
	priceMoneyBind      = 1
	priceMoney          = 2
	equipmentTableShort = 19
)

var (
	ErrNotSellable      = errors.New("cửa hàng không mua vật phẩm này")
	ErrValuableItem     = errors.New("vật phẩm quý cần mật khẩu rương")
	errSalesUnavailable = errors.New("shop sales are not set up")
)

type AssetKeeper interface {
	Sell(ctx context.Context, sale grant.Sale, store grant.SaleStore) (*grant.SaleOutcome, error)
}

type SellQuote struct {
	Each     int64
	Valuable bool
}

func (s *shopService) SetSales(keeper AssetKeeper, store grant.SaleStore) {
	s.keeper, s.saleStore = keeper, store
}

func (s *shopService) Quote(it *domainitem.Item) (SellQuote, error) {
	if s.gameDataRec == nil || it == nil || it.SlotType != domainitem.SlotTypeBag || it.StackCount < 1 {
		return SellQuote{}, ErrNotSellable
	}
	price, gold, tradable, color, known := s.saleTemplate(it)
	if !known || tradable <= 0 {
		return SellQuote{}, ErrNotSellable
	}
	each := int64(price) / saleDivisor
	if gold > 0 {
		each = 1
	}
	each = min(each, s.cheapestSilver(it.TemplateID, it.ItemType == domainitem.ItemTypeEquipment))
	if each <= 0 {
		return SellQuote{}, ErrNotSellable
	}
	return SellQuote{Each: each, Valuable: color > valuableColor}, nil
}

func (s *shopService) saleTemplate(it *domainitem.Item) (price, gold, tradable, color float64, known bool) {
	if it.ItemType == domainitem.ItemTypeEquipment {
		if tpl := s.gameDataRec.GetEquipment(it.TemplateID); tpl != nil {
			return tpl.Price, tpl.Gold, tpl.Tradable, tpl.Color, true
		}
		return 0, 0, 0, 0, false
	}
	if tpl := s.gameDataRec.GetItem(it.TemplateID); tpl != nil {
		return tpl.Price, tpl.Gold, tpl.Tradable, tpl.Color, true
	}
	return 0, 0, 0, 0, false
}

type saleKey struct {
	templateID  int
	isEquipment bool
}

func (s *shopService) cheapestSilver(templateID int, isEquipment bool) int64 {
	s.silverMu.Lock()
	defer s.silverMu.Unlock()
	if revision := s.gameDataRec.ShopRevision(); s.silver == nil || s.silverAt != revision {
		s.silver, s.silverAt = map[saleKey]int64{}, revision
		for _, slot := range s.gameDataRec.GetAllShopSlots() {
			price := silverPrice(slot)
			if price <= 0 {
				continue
			}
			key := saleKey{int(slot.ItemID), int(slot.Type) == equipmentTableShort}
			if known, listed := s.silver[key]; !listed || price < known {
				s.silver[key] = price
			}
		}
	}
	if price, listed := s.silver[saleKey{templateID, isEquipment}]; listed {
		return price
	}
	return math.MaxInt64
}

func silverPrice(slot *models.ShopSlotTemplate) int64 {
	if kind := int(slot.PType1); kind > 0 {
		if kind == priceMoneyBind || kind == priceMoney {
			return int64(slot.PNum1)
		}
		return 0
	}
	if slot.Gold > 0 {
		return 0
	}
	return int64(slot.Money)
}

func (s *shopService) SellItem(ctx context.Context, characterID int64, inventoryItemID int64, confirmed bool) (*SellResult, error) {
	if s.keeper == nil || s.saleStore == nil || s.itemService == nil {
		return nil, errSalesUnavailable
	}
	it, err := s.itemService.GetItemByID(ctx, characterID, inventoryItemID)
	if err != nil {
		return nil, err
	}
	quote, err := s.Quote(it)
	if err != nil {
		return nil, err
	}
	if quote.Valuable && !confirmed {
		return nil, ErrValuableItem
	}
	sale := grant.Sale{CharacterID: characterID, ItemID: it.ID, StackCount: it.StackCount}
	total := quote.Each * int64(it.StackCount)
	if it.IsBound {
		sale.MoneyBind = total
	} else {
		sale.Money = total
	}
	slot := it.CalculateSID()
	outcome, err := s.keeper.Sell(ctx, sale, s.saleStore)
	if err != nil {
		return nil, err
	}
	return &SellResult{ItemID: it.ID, SlotID: slot, Paid: total, Bound: it.IsBound, NewMoney: outcome.Money, NewMoneyBind: outcome.MoneyBind}, nil
}
