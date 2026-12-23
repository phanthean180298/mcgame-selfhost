// Tests that a refused purchase costs nothing and that a quantity can never pay the player.
package shop

import (
	"context"
	"errors"
	"testing"

	appitem "mcgame-server/internal/application/item"
	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

func TestBuyItem_RefusedPurchaseCostsNothing(t *testing.T) {
	cases := map[string]struct {
		amount   int
		freeBags int
		want     error
	}{
		"negative amount": {amount: -1000, freeBags: 5, want: ErrInvalidAmount},
		"zero amount":     {amount: 0, freeBags: 5, want: ErrInvalidAmount},
		"huge amount":     {amount: maxPurchaseAmount + 1, freeBags: 5, want: ErrInvalidAmount},
		"full bag":        {amount: 1, freeBags: 0, want: pkgerrors.ErrInventoryFull},
		"partly fits":     {amount: 3, freeBags: 2, want: pkgerrors.ErrInventoryFull},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			ctx := context.Background()
			itemRepo := newPurchaseSyncItemRepo()
			itemService := appitem.NewService(itemRepo, zap.NewNop())
			manager := newPurchaseSyncTestManager(t, models.ItemTemplateTemplate{ID: 158, Name: "Potion", Price: 1, StackMax: 1})
			itemService.SetGameDataManager(manager)
			buyer := &character.Character{ID: 1, MoneyBind: 500, BagSlotNum: 1}
			service := NewService()
			service.SetGameDataManager(manager)
			service.SetItemService(itemService)
			service.SetCharacterRepository(newVIPShopCharacterRepo(buyer))
			for slot := 0; slot < domainitem.DefaultBagSlots-tc.freeBags; slot++ {
				if err := itemRepo.Create(ctx, domainitem.NewItem(1, 7, domainitem.ItemTypeConsumable, domainitem.SlotTypeBag, slot)); err != nil {
					t.Fatal(err)
				}
			}
			before := len(itemRepo.items)

			if _, err := service.BuyItem(ctx, 1, 158, tc.amount); !errors.Is(err, tc.want) {
				t.Fatalf("error = %v, want %v", err, tc.want)
			}
			after, _ := service.(*shopService).charRepo.FindByID(ctx, 1)
			if after.MoneyBind != 500 {
				t.Fatalf("money = %d, want 500", after.MoneyBind)
			}
			if len(itemRepo.items) != before {
				t.Fatalf("items = %d, want %d", len(itemRepo.items), before)
			}
		})
	}
}
