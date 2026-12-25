// Tests of goods taken off sale and of prices changed while the server runs.
package shop

import (
	"context"
	"encoding/json"
	"errors"
	"testing"

	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

type slotRepo struct {
	gamedata.Repository
	slots []models.ShopSlotTemplate
}

func (r *slotRepo) GetAllByTable(context.Context, string) ([]json.RawMessage, error) {
	rows := make([]json.RawMessage, 0, len(r.slots))
	for _, slot := range r.slots {
		raw, err := json.Marshal(slot)
		if err != nil {
			return nil, err
		}
		rows = append(rows, raw)
	}
	return rows, nil
}

func TestPurchase_ClosedSlotIsNotSold(t *testing.T) {
	for way := range buyWays(nil) {
		service, itemRepo, _ := newPricedShop(t)
		loadShopSlots(t, service.(*shopService).gameDataRec, models.ShopSlotTemplate{ID: 2, Sid: 4, Type: 29, ItemID: potionID, Gold: 5, Closed: true})
		if err := buyWays(service)[way](2); !errors.Is(err, ErrNotForSale) || len(itemRepo.items) != 0 {
			t.Fatalf("%s: error = %v, items = %d", way, err, len(itemRepo.items))
		}
	}
}

func TestPurchase_GoldPriceIsChargedWhenThePointColumnIsFilledToo(t *testing.T) {
	for _, way := range []string{"npc", "system", "cart"} {
		service, _, _ := newPricedShop(t)
		loadShopSlots(t, service.(*shopService).gameDataRec, models.ShopSlotTemplate{ID: 2, Sid: 4, Type: 29, ItemID: potionID, Gold: 5, Point: 5})
		if err := buyWays(service)[way](2); err != nil {
			t.Fatalf("%s: %v", way, err)
		}
		buyer := service.(*shopService).charRepo.(*vipShopCharacterRepo).items[1]
		if buyer.GoldBind != 95 || buyer.Honor != 50 {
			t.Fatalf("%s: bound gold = %d, points = %d, want 95, 50", way, buyer.GoldBind, buyer.Honor)
		}
	}
}

func TestVIPShopPool_LeavesOutClosedSlots(t *testing.T) {
	service, _, _ := newPricedShop(t)
	s := service.(*shopService)
	loadShopSlots(t, s.gameDataRec, models.ShopSlotTemplate{ID: 9, Sid: vipShopSID, Type: 29, ItemID: potionID, Gold: 5, Closed: true})
	pool, err := s.vipShopPool()
	if err != nil || len(pool) != 1 || pool[0].ID != 4 {
		t.Fatalf("pool = %v, err = %v, want only slot 4", pool, err)
	}
}

func TestCheapestSilver_FollowsAPriceChangedWhileTheServerRuns(t *testing.T) {
	repo := &slotRepo{slots: []models.ShopSlotTemplate{{ID: 1, Sid: 4, Type: 29, ItemID: 5, Money: 40}}}
	manager := gamedata.NewManager(repo, zap.NewNop())
	service := &shopService{gameDataRec: manager}
	for _, price := range []float64{40, 3} {
		repo.slots[0].Money = price
		if err := manager.Reload(context.Background(), "data_tbl_shop_slot"); err != nil {
			t.Fatal(err)
		}
		if got := service.cheapestSilver(5, false); got != int64(price) {
			t.Fatalf("cheapest = %d, want %v", got, price)
		}
	}
}
