// Tests that the price shown is the price paid.
package shop

import (
	"context"
	"errors"
	"slices"
	"testing"

	"mcgame-server/internal/gamedata/models"
)

func TestLivePrices_TellWhatEveryPurchaseCharges(t *testing.T) {
	service, _, _ := newPricedShop(t)
	found := service.LivePricesOf(4)
	want := map[int64][]Price{1: {{PriceSilver, 10}}, 2: {{PriceGold, 5}}, 3: {{PriceGold, 7}}, 8: {{PriceGold, 5}}, 777: {{PriceSilver, 1}}}
	if len(found.Goods) != len(want) {
		t.Fatalf("goods = %v", found.Goods)
	}
	for id, prices := range want {
		if !slices.Equal(found.Goods[id], prices) {
			t.Fatalf("slot %d: %v, want %v", id, found.Goods[id], prices)
		}
	}
	slices.Sort(found.Closed)
	if !slices.Equal(found.Closed, []int64{5, 6, 7}) {
		t.Fatalf("closed = %v", found.Closed)
	}
	if vip := service.LivePricesOf(vipShopSID); len(vip.Goods)+len(vip.Closed) != 0 {
		t.Fatalf("vip = %v", vip)
	}
}

func TestLivePrices_HoldBothCurrenciesOfASpecialPrice(t *testing.T) {
	service, _, _ := newPricedShop(t)
	loadShopSlots(t, service.(*shopService).gameDataRec, models.ShopSlotTemplate{ID: 2, Sid: 4, Type: 29, ItemID: potionID, PType1: 12, PNum1: 3, PType2: 13, PNum2: 4})
	if got := service.LivePrices([]int{2, 404}); !slices.Equal(got.Goods[2], []Price{{12, 3}, {13, 4}}) || !slices.Equal(got.Closed, []int64{404}) {
		t.Fatalf("got %v", got)
	}
}

func TestPurchase_IsRefusedWhenThePriceShownIsOld(t *testing.T) {
	ways := func(service ShopService, shown []Price) map[string]func() error {
		ctx := context.Background()
		return map[string]func() error{
			"npc":    func() error { _, err := service.BuyItem(ctx, 1, 2, 1, shown...); return err },
			"system": func() error { _, err := service.BuySystemItem(ctx, 1, 2, 1, shown...); return err },
			"cart": func() error {
				_, err := service.BuySystemItemMulti(ctx, 1, []PurchaseRequest{{ShopSlotID: 2, Amount: 1, Shown: shown}})
				return err
			},
		}
	}
	for name := range ways(nil, nil) {
		service, items, _ := newPricedShop(t)
		for _, old := range [][]Price{{{PriceGold, 4}}, {{PriceSilver, 5}}, {{PriceGold, 5}, {12, 1}}} {
			if err := ways(service, old)[name](); !errors.Is(err, ErrPriceChanged) || len(items.items) != 0 {
				t.Fatalf("%s %v: error = %v, items = %d", name, old, err, len(items.items))
			}
		}
		buyer := service.(*shopService).charRepo.(*vipShopCharacterRepo).items[1]
		if buyer.GoldBind != 100 {
			t.Fatalf("%s: gold = %d after refusals", name, buyer.GoldBind)
		}
		if err := ways(service, []Price{{PriceGold, 5}})[name](); err != nil {
			t.Fatalf("%s: %v", name, err)
		}
	}
	service, _, _ := newPricedShop(t)
	if _, err := service.BuySystemItem(context.Background(), 1, 1, 1, Price{PriceSilver, 9}); !errors.Is(err, ErrPriceChanged) {
		t.Fatalf("silver slot through the system shop: %v", err)
	}
}
