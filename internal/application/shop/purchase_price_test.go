// Tests that a purchase only accepts something a shop really sells and always charges its listed price.
package shop

import (
	"context"
	"encoding/json"
	"errors"
	"testing"

	appitem "mcgame-server/internal/application/item"
	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

const (
	potionID  = 158
	featherID = 2905
)

func newPricedShop(t *testing.T) (ShopService, *purchaseSyncItemRepo, *character.Character) {
	t.Helper()
	manager := newPurchaseSyncTestManager(t, models.ItemTemplateTemplate{ID: 777, Name: "Other", Price: 1, StackMax: 99})
	feather, err := json.Marshal(models.ItemTemplateTemplate{ID: featherID, Name: "Feather", Type: 518, StackMax: 99})
	if err != nil {
		t.Fatal(err)
	}
	potion, err := json.Marshal(models.ItemTemplateTemplate{ID: potionID, Name: "Potion", Price: 7, Gold: 7, StackMax: 99})
	if err != nil {
		t.Fatal(err)
	}
	if err := manager.GetCache().LoadTable(models.TableItemTemplate, []json.RawMessage{potion, feather}); err != nil {
		t.Fatal(err)
	}
	loadShopSlots(t, manager,
		models.ShopSlotTemplate{ID: 1, Sid: 4, Type: 29, ItemID: potionID, Money: 10},
		models.ShopSlotTemplate{ID: 2, Sid: 4, Type: 29, ItemID: potionID, Gold: 5},
		models.ShopSlotTemplate{ID: 3, Sid: 4, Type: 29, ItemID: potionID},
		models.ShopSlotTemplate{ID: 4, Sid: vipShopSID, Type: 29, ItemID: potionID, Gold: 5},
		models.ShopSlotTemplate{ID: 5, Sid: 4, Type: 29, ItemID: featherID, Gold: 5},
		models.ShopSlotTemplate{ID: 7, Sid: 4, Type: 29, ItemID: potionID, Point: 30},
		models.ShopSlotTemplate{ID: 6, Sid: 4, Type: 29, ItemID: potionID, PType1: 1},
		models.ShopSlotTemplate{ID: 8, Sid: 4, Type: 29, ItemID: potionID, Gold: 5, Gt: 1},
	)

	itemRepo := newPurchaseSyncItemRepo()
	itemService := appitem.NewService(itemRepo, zap.NewNop())
	itemService.SetGameDataManager(manager)
	buyer := &character.Character{ID: 1, MoneyBind: 100, GoldBind: 100, Honor: 50, BagSlotNum: 1, SelectedGoldType: 3, SelectedMoneyType: 1}
	service := NewService()
	service.SetGameDataManager(manager)
	service.SetItemService(itemService)
	service.SetCharacterRepository(newVIPShopCharacterRepo(buyer))
	return service, itemRepo, buyer
}

func buyWays(service ShopService) map[string]func(slotID int) error {
	ctx := context.Background()
	return map[string]func(int) error{
		"npc":    func(id int) error { _, err := service.BuyItem(ctx, 1, id, 1); return err },
		"system": func(id int) error { _, err := service.BuySystemItem(ctx, 1, id, 1); return err },
		"cart": func(id int) error {
			_, err := service.BuySystemItemMulti(ctx, 1, []PurchaseRequest{{ShopSlotID: id, Amount: 1}})
			return err
		},
	}
}

func TestPurchase_RefusesWhatNoShopSells(t *testing.T) {
	cases := map[string]struct {
		slotID int
		want   error
	}{
		"item template id":      {slotID: potionID, want: ErrNotForSale},
		"unknown id":            {slotID: 999999, want: ErrNotForSale},
		"vip slot":              {slotID: 4, want: ErrNotForSale},
		"item without a use":    {slotID: 5, want: ErrFeatureClosed},
		"special currency at 0": {slotID: 6, want: ErrNotForSale},
	}
	for name, tc := range cases {
		for way := range buyWays(nil) {
			t.Run(name+"/"+way, func(t *testing.T) {
				service, itemRepo, _ := newPricedShop(t)
				if err := buyWays(service)[way](tc.slotID); !errors.Is(err, tc.want) {
					t.Fatalf("error = %v, want %v", err, tc.want)
				}
				if len(itemRepo.items) != 0 {
					t.Fatalf("items = %d, want 0", len(itemRepo.items))
				}
			})
		}
	}
}

func TestBuySystemItem_ChargesSilverWhenTheSlotIsPricedInSilver(t *testing.T) {
	service, _, _ := newPricedShop(t)
	result, err := service.BuySystemItem(context.Background(), 1, 1, 2)
	if err != nil {
		t.Fatal(err)
	}
	if result.Cost != 20 || result.CurrencyType != 1 || result.NewMoney != 80 {
		t.Fatalf("cost=%d currency=%d left=%d, want 20, 1, 80", result.Cost, result.CurrencyType, result.NewMoney)
	}
}

func TestBuySystemItemMulti_RefusesASlotWithoutGoldOrPointPrice(t *testing.T) {
	for _, slotID := range []int{1, 3} {
		service, itemRepo, _ := newPricedShop(t)
		_, err := service.BuySystemItemMulti(context.Background(), 1, []PurchaseRequest{{ShopSlotID: 2, Amount: 1}, {ShopSlotID: slotID, Amount: 1}})
		if !errors.Is(err, ErrNotForSale) {
			t.Fatalf("slot %d: error = %v, want ErrNotForSale", slotID, err)
		}
		if len(itemRepo.items) != 0 {
			t.Fatalf("slot %d: items = %d, want 0", slotID, len(itemRepo.items))
		}
	}
}

func TestBuyItem_BonusPointsBuyNothing(t *testing.T) {
	service, itemRepo, _ := newPricedShop(t)
	if _, err := service.BuyItem(context.Background(), 1, 7, 1); !errors.Is(err, ErrNotForSale) {
		t.Fatalf("error = %v, want ErrNotForSale", err)
	}
	if len(itemRepo.items) != 0 {
		t.Fatalf("items = %d, want 0", len(itemRepo.items))
	}
}

func TestBuySystemItemMulti_TakesOnlyFreeGoldForGoodsMarkedSo(t *testing.T) {
	service, itemRepo, _ := newPricedShop(t)
	buyer := service.(*shopService).charRepo.(*vipShopCharacterRepo).items[1]
	order := []PurchaseRequest{{ShopSlotID: 8, Amount: 2}, {ShopSlotID: 2, Amount: 1}}
	if _, err := service.BuySystemItemMulti(context.Background(), 1, order); err == nil {
		t.Fatal("bound gold paid for goods that take free gold only")
	}
	if len(itemRepo.items) != 0 || buyer.GoldBind != 100 {
		t.Fatalf("items=%d bound gold=%d, want 0, 100", len(itemRepo.items), buyer.GoldBind)
	}
	buyer.Gold = 50
	if _, err := service.BuySystemItemMulti(context.Background(), 1, order); err != nil {
		t.Fatal(err)
	}
	buyer = service.(*shopService).charRepo.(*vipShopCharacterRepo).items[1]
	if buyer.Gold != 40 || buyer.GoldBind != 95 {
		t.Fatalf("gold=%d bound gold=%d, want 40, 95", buyer.Gold, buyer.GoldBind)
	}
}
