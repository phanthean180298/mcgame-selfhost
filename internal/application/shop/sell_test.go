// Tests of the sale price: what the client shows, and never more than a shop asks for the same thing.
package shop

import (
	"context"
	"encoding/json"
	"errors"
	"testing"

	appitem "mcgame-server/internal/application/item"
	"mcgame-server/internal/domain/grant"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

type fakeKeeper struct{ sales []grant.Sale }

func (k *fakeKeeper) Sell(_ context.Context, sale grant.Sale, _ grant.SaleStore) (*grant.SaleOutcome, error) {
	k.sales = append(k.sales, sale)
	return &grant.SaleOutcome{Money: sale.Money, MoneyBind: sale.MoneyBind}, nil
}

func TestSellItem_PriceAndRefusals(t *testing.T) {
	templates := []models.ItemTemplateTemplate{
		{ID: 1, Price: 100, Tradable: 1}, {ID: 2, Price: 100, Tradable: 1}, {ID: 3, Price: 100, Tradable: 1},
		{ID: 4, Price: 100, Gold: 9, Tradable: 1}, {ID: 5, Price: 100}, {ID: 6, Price: 3, Tradable: 1},
		{ID: 7, Price: 100, Tradable: 1, Color: 3}, {ID: 8, Price: 100, Tradable: 1},
	}
	rows := make([]json.RawMessage, 0, len(templates))
	for _, template := range templates {
		raw, err := json.Marshal(template)
		if err != nil {
			t.Fatal(err)
		}
		rows = append(rows, raw)
	}
	manager := newPurchaseSyncTestManager(t, models.ItemTemplateTemplate{ID: 777, Price: 1, StackMax: 99})
	if err := manager.GetCache().LoadTable(models.TableItemTemplate, rows); err != nil {
		t.Fatal(err)
	}
	loadShopSlots(t, manager,
		models.ShopSlotTemplate{ID: 1, Sid: 4, Type: 29, ItemID: 2, PType1: 1, PNum1: 6},
		models.ShopSlotTemplate{ID: 2, Sid: 4, Type: 29, ItemID: 2, Money: 90},
		models.ShopSlotTemplate{ID: 3, Sid: 4, Type: 29, ItemID: 3, PType1: 10, PNum1: 5},
		models.ShopSlotTemplate{ID: 4, Sid: 4, Type: 19, ItemID: 8, Money: 2},
	)
	cases := map[string]struct {
		template  int
		count     int
		bound     bool
		confirmed bool
		worn      bool
		paid      int64
		want      error
	}{
		"quarter of the price":       {template: 1, count: 3, paid: 75},
		"bound pays bound":           {template: 1, count: 2, bound: true, paid: 50},
		"capped by the cheapest":     {template: 2, count: 1, paid: 6},
		"point price is no cap":      {template: 3, count: 1, paid: 25},
		"gold item pays one":         {template: 4, count: 4, paid: 4},
		"equipment price is no cap":  {template: 8, count: 1, paid: 25},
		"not tradable":               {template: 5, count: 1, want: ErrNotSellable},
		"too cheap":                  {template: 6, count: 1, want: ErrNotSellable},
		"unknown template":           {template: 99, count: 1, want: ErrNotSellable},
		"worn":                       {template: 1, count: 1, worn: true, want: ErrNotSellable},
		"valuable without password":  {template: 7, count: 1, want: ErrValuableItem},
		"valuable with the password": {template: 7, count: 1, confirmed: true, paid: 25},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			ctx := context.Background()
			repo := newPurchaseSyncItemRepo()
			items := appitem.NewService(repo, zap.NewNop())
			items.SetGameDataManager(manager)
			keeper := &fakeKeeper{}
			service := NewService()
			service.SetGameDataManager(manager)
			service.SetItemService(items)
			service.SetSales(keeper, func(context.Context, grant.Sale) error { return nil })
			it := domainitem.NewItem(1, tc.template, domainitem.ItemTypeConsumable, domainitem.SlotTypeBag, 0)
			it.StackCount, it.IsBound = tc.count, tc.bound
			if tc.worn {
				it.SlotType = domainitem.SlotTypeEquipped
			}
			if err := repo.Create(ctx, it); err != nil {
				t.Fatal(err)
			}
			result, err := service.SellItem(ctx, 1, it.ID, tc.confirmed)
			if !errors.Is(err, tc.want) {
				t.Fatalf("error = %v, want %v", err, tc.want)
			}
			if tc.want != nil {
				if len(keeper.sales) != 0 {
					t.Fatal("a refused sale reached the store")
				}
				return
			}
			sale := keeper.sales[0]
			if result.Paid != tc.paid || sale.Money+sale.MoneyBind != tc.paid || (sale.MoneyBind > 0) != tc.bound || sale.StackCount != tc.count {
				t.Fatalf("paid %d, sale %+v, want %d", result.Paid, sale, tc.paid)
			}
		})
	}
}

func TestSellItem_RefusesAnotherPlayersItem(t *testing.T) {
	service, repo, _ := newPricedShop(t)
	keeper := &fakeKeeper{}
	service.SetSales(keeper, func(context.Context, grant.Sale) error { return nil })
	it := domainitem.NewItem(2, potionID, domainitem.ItemTypeConsumable, domainitem.SlotTypeBag, 0)
	if err := repo.Create(context.Background(), it); err != nil {
		t.Fatal(err)
	}
	if _, err := service.SellItem(context.Background(), 1, it.ID, true); err == nil || len(keeper.sales) != 0 {
		t.Fatalf("error = %v, sales = %d", err, len(keeper.sales))
	}
}
