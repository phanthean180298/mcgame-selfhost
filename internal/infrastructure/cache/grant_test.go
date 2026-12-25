// Tests for Grant: memory changes only when the database accepted the grant, and only once.
package cache

import (
	"context"
	"errors"
	"sync"
	"sync/atomic"
	"testing"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/grant"
	"mcgame-server/internal/domain/item"
)

func newGrantPlayer(t *testing.T, bags int) (*PlayerCache, *PlayerData) {
	t.Helper()
	cache, charRepo, itemRepo, _, _, _ := newTestPlayerCache(t)
	charRepo.characters[1] = &character.Character{ID: 1, Money: 100, Gold: 10, BagSlotNum: bags}
	itemRepo.items[10] = &item.Item{ID: 10, CharacterID: 1, SlotType: item.SlotTypeBag, SlotIndex: 0, StackCount: 1}
	data, err := cache.LoadPlayer(context.Background(), 1)
	if err != nil {
		t.Fatal(err)
	}
	return cache, data
}

func newStacks(count int) []*item.Item {
	stacks := make([]*item.Item, 0, count)
	for range count {
		stacks = append(stacks, item.NewItem(0, 7, item.ItemTypeConsumable, item.SlotTypeBag, 0))
	}
	return stacks
}

func TestGrant_AddsItemsAndCurrencyAfterTheDatabase(t *testing.T) {
	cache, data := newGrantPlayer(t, 1)
	outcome, err := cache.Grant(context.Background(),
		grant.Assets{CharacterID: 1, Money: 50, Gold: 3, Items: newStacks(2)},
		func(_ context.Context, items []*item.Item) error {
			assertWallet(t, data, 100, 10)
			for i, it := range items {
				it.ID = int64(100 + i)
			}
			return nil
		})
	if err != nil {
		t.Fatal(err)
	}
	assertWallet(t, data, 150, 13)
	if outcome.Money != 150 || outcome.Gold != 13 || len(outcome.Items) != 2 {
		t.Fatalf("outcome %+v", outcome)
	}
	if got := data.GetItem(101); got == nil || got.SlotIndex != 2 || got.CharacterID != 1 {
		t.Fatalf("second item is %+v", got)
	}
}

func TestGrant_RefusedLeavesMemoryAlone(t *testing.T) {
	cache, data := newGrantPlayer(t, 1)
	refused := errors.New("refused")
	for name, tc := range map[string]struct {
		assets grant.Assets
		want   error
	}{
		"database": {grant.Assets{CharacterID: 1, Money: 5, Items: newStacks(1)}, refused},
		"bag full": {grant.Assets{CharacterID: 1, Money: 5, Items: newStacks(30)}, grant.ErrBagFull},
		"negative": {grant.Assets{CharacterID: 1, Money: -5}, grant.ErrInvalid},
		"offline":  {grant.Assets{CharacterID: 2, Money: 5}, grant.ErrOffline},
	} {
		_, err := cache.Grant(context.Background(), tc.assets, func(context.Context, []*item.Item) error { return refused })
		if !errors.Is(err, tc.want) {
			t.Errorf("%s: error = %v, want %v", name, err, tc.want)
		}
		assertWallet(t, data, 100, 10)
		if len(data.Items) != 1 {
			t.Errorf("%s: items = %d, want 1", name, len(data.Items))
		}
	}
}

func TestGrant_FiftyCallsAtOncePayOnce(t *testing.T) {
	cache, data := newGrantPlayer(t, 1)
	var claimed atomic.Bool
	already := errors.New("already")
	var wg sync.WaitGroup
	for range 50 {
		wg.Go(func() {
			_, _ = cache.Grant(context.Background(), grant.Assets{CharacterID: 1, Money: 1},
				func(context.Context, []*item.Item) error {
					if claimed.Swap(true) {
						return already
					}
					return nil
				})
		})
	}
	wg.Wait()
	assertWallet(t, data, 101, 10)
}

func TestFreeBagSlots_StopsAtTheBagsThePlayerOwns(t *testing.T) {
	_, data := newGrantPlayer(t, 1)
	free := data.freeBagSlots()
	if len(free) != 29 || free[len(free)-1] != 29 {
		t.Fatalf("free slots = %v, want 1 to 29", free)
	}
}

func TestGrant_TakesPointsOnlyWhenTheDatabaseDid(t *testing.T) {
	cache, data := newGrantPlayer(t, 1)
	data.Character.Xcds2403p = 500
	assets := grant.Assets{CharacterID: 1, Items: newStacks(1), PointType: character.CurrencyXcds2403p, PointCost: 120}
	refused := errors.New("refused")
	if _, err := cache.Grant(context.Background(), assets, func(context.Context, []*item.Item) error { return refused }); !errors.Is(err, refused) {
		t.Fatalf("got %v", err)
	}
	if data.Character.Xcds2403p != 500 {
		t.Fatalf("a refused purchase took points: %d", data.Character.Xcds2403p)
	}
	outcome, err := cache.Grant(context.Background(), assets, func(_ context.Context, items []*item.Item) error { items[0].ID = 100; return nil })
	if err != nil || outcome.Points != 380 || data.Character.Xcds2403p != 380 {
		t.Fatalf("outcome %+v, points %d, %v", outcome, data.Character.Xcds2403p, err)
	}
	assets.PointType = -1
	if _, err := cache.Grant(context.Background(), assets, func(context.Context, []*item.Item) error { return nil }); !errors.Is(err, grant.ErrInvalid) {
		t.Fatalf("unknown points: %v", err)
	}
}
