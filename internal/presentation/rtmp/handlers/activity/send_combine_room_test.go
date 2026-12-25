package activity

import (
	"context"
	"testing"

	appitem "mcgame-server/internal/application/item"
	"mcgame-server/internal/application/sendcombine"
	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

type bundleStates struct {
	version int
	raw     []byte
}

func (b *bundleStates) Get(context.Context, int64, string) (int, []byte, error) {
	return b.version, b.raw, nil
}

func (b *bundleStates) Save(_ context.Context, _ int64, _ string, version int, raw []byte) (bool, error) {
	if version != b.version {
		return false, nil
	}
	b.version, b.raw = version+1, raw
	return true, nil
}

func bundleShop(states *bundleStates, gold int64, filled int) (*Handler, *domainchar.Character, *fakeSendCombineItemRepo) {
	char := &domainchar.Character{ID: 3, Gold: gold}
	items := newFakeSendCombineItemRepo()
	for slot := range filled {
		_ = items.Create(context.Background(), &domainitem.Item{CharacterID: 3, TemplateID: 99999, StackCount: 1, SlotType: domainitem.SlotTypeBag, SlotIndex: slot})
	}
	handler := NewHandler(appitem.NewService(items, zap.NewNop()), zap.NewNop())
	handler.SetCharacterRepository(&fakeSendCombineCharacterRepo{character: char})
	handler.SetBundlePurchases(sendcombine.NewPurchases(states))
	return handler, char, items
}

func buyFirstBundle(t *testing.T, handler *Handler) int {
	t.Helper()
	result, err := handler.BuySendCombine(&rtmp.RPCContext{Context: context.Background(), CharacterID: "3"}, []interface{}{"0"})
	if err != nil {
		t.Fatal(err)
	}
	return result.(int)
}

func TestBundleNeedsRoomForAllOfItsItems(t *testing.T) {
	probe, _, probeItems := bundleShop(&bundleStates{}, 0, 0)
	size := 0
	for probe.itemService.EnsureBagRoomForAll(context.Background(), 3, nil, []appitem.BagGrant{{TemplateID: 99999, ItemType: domainitem.ItemTypeEquipment, Count: 1}}) == nil {
		_ = probeItems.Create(context.Background(), &domainitem.Item{CharacterID: 3, TemplateID: 99999, StackCount: 1, SlotType: domainitem.SlotTypeBag, SlotIndex: size})
		size++
	}
	states := &bundleStates{}
	handler, char, items := bundleShop(states, 100000, size-1)
	if got := buyFirstBundle(t, handler); got != 0 || char.Gold != 100000 || len(items.items) != size-1 || states.version != 0 {
		t.Fatalf("bought %d, gold %d, items %d of %d", got, char.Gold, len(items.items), size-1)
	}
}

func TestBundleLimitHoldsAfterRestart(t *testing.T) {
	states := &bundleStates{}
	for want := 1; want <= 5; want++ {
		handler, _, _ := bundleShop(states, 100000, 0)
		if got := buyFirstBundle(t, handler); got != want {
			t.Fatalf("bought %d, want %d", got, want)
		}
	}
	handler, char, items := bundleShop(states, 100000, 0)
	if got := buyFirstBundle(t, handler); got != 5 || char.Gold != 100000 || len(items.items) != 0 {
		t.Fatalf("past the limit: bought %d, gold %d, items %d", got, char.Gold, len(items.items))
	}
}
