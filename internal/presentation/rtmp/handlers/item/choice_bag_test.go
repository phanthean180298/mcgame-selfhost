// A choice bag pays before it gives: one bag, one reward, whatever the client sends.
package item

import (
	"context"
	"errors"
	"testing"

	appitem "mcgame-server/internal/application/item"
	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/infrastructure/rtmp"
)

type failingPetService struct{}

func (failingPetService) ContractPets(context.Context, int64, []int) ([]*domainpet.Pet, error) {
	return nil, errors.New("no room")
}

func (failingPetService) ContractPetsWithQuality(context.Context, int64, []int, int) ([]*domainpet.Pet, error) {
	return nil, errors.New("no room")
}

func choiceBagSetup(t *testing.T, stack, picks int, choices ...*appitem.GiftBoxChoice) (*Handler, *rtmp.RPCContext, *domainitem.Item) {
	t.Helper()
	bag := &domainitem.Item{ID: 77, CharacterID: 1, TemplateID: 1001, ItemType: domainitem.ItemTypeConsumable, SlotType: domainitem.SlotTypeBag, StackCount: stack, IsBound: true}
	handler, ctx := buildItemTestHandler(t, &domainchar.Character{ID: 1, Name: "tester", Level: 50}, bag)
	handler.offerChoices(ctx, 1, bag, &appitem.GiftBoxData{Choices: choices, GetNum: picks})
	return handler, ctx, bag
}

func pick(t *testing.T, handler *Handler, ctx *rtmp.RPCContext, idx int) int {
	t.Helper()
	got, err := handler.SelMultiItemByIdx(ctx, []interface{}{float64(0), float64(idx)})
	if err != nil {
		t.Fatal(err)
	}
	return got.(int)
}

func carried(t *testing.T, handler *Handler, ctx *rtmp.RPCContext, templateID int) (count int, allBound bool) {
	t.Helper()
	items, err := handler.itemService.GetAllItems(ctx.Context, 1)
	if err != nil {
		t.Fatal(err)
	}
	allBound = true
	for _, it := range items {
		if it.TemplateID == templateID {
			count += it.StackCount
			allBound = allBound && it.IsBound
		}
	}
	return count, allBound
}

func reward(id int) *appitem.GiftBoxChoice {
	return &appitem.GiftBoxChoice{TableType: 29, ID: id, StackNum: 1}
}

func TestChoiceBagTakesOneBagForOneReward(t *testing.T) {
	handler, ctx, _ := choiceBagSetup(t, 3, 1, reward(501), reward(502))
	if got := pick(t, handler, ctx, 1); got != 0 {
		t.Fatalf("first pick = %d", got)
	}
	if got := pick(t, handler, ctx, 0); got != -1 {
		t.Fatalf("second pick = %d, want refused", got)
	}
	bags, _ := carried(t, handler, ctx, 1001)
	first, _ := carried(t, handler, ctx, 501)
	second, bound := carried(t, handler, ctx, 502)
	if bags != 2 || first != 0 || second != 1 || !bound {
		t.Fatalf("bags %d, rewards %d and %d, bound %v", bags, first, second, bound)
	}
}

func TestChoiceBagGivesNothingWhenTheBagIsGone(t *testing.T) {
	handler, ctx, bag := choiceBagSetup(t, 1, 1, reward(501))
	if err := handler.itemService.ConsumeItemByID(ctx.Context, 1, bag.ID); err != nil {
		t.Fatal(err)
	}
	if got := pick(t, handler, ctx, 0); got != -1 {
		t.Fatalf("pick = %d, want refused", got)
	}
	if count, _ := carried(t, handler, ctx, 501); count != 0 {
		t.Fatal("a reward came without a bag")
	}
}

func TestChoiceBagComesBackWhenTheRewardFails(t *testing.T) {
	handler, ctx, _ := choiceBagSetup(t, 1, 1, &appitem.GiftBoxChoice{TableType: 12, ID: 702, StackNum: 1})
	handler.itemService.SetPetService(failingPetService{})
	if got := pick(t, handler, ctx, 0); got != -1 {
		t.Fatalf("pick = %d, want refused", got)
	}
	if bags, _ := carried(t, handler, ctx, 1001); bags != 1 {
		t.Fatalf("bags = %d, want 1", bags)
	}
}

func TestChoiceBagKeepsPlacesBetweenPicks(t *testing.T) {
	handler, ctx, _ := choiceBagSetup(t, 1, 2, reward(501), reward(502), reward(503))
	if got := pick(t, handler, ctx, 0); got != 1 {
		t.Fatalf("first pick = %d, want 1 left", got)
	}
	for _, bad := range []int{0, -1, 9} {
		if got := pick(t, handler, ctx, bad); got != -1 {
			t.Fatalf("pick %d = %d, want refused", bad, got)
		}
	}
	if got := pick(t, handler, ctx, 2); got != 0 {
		t.Fatalf("last pick = %d", got)
	}
	if count, _ := carried(t, handler, ctx, 503); count != 1 {
		t.Fatal("the picked place gave another reward")
	}
}

func TestGiftsWithoutEffectTakeNothing(t *testing.T) {
	gift := &domainitem.Item{ID: 78, CharacterID: 1, TemplateID: 32, ItemType: domainitem.ItemTypeConsumable, SlotType: domainitem.SlotTypeBag, StackCount: 5}
	card := &domainitem.Item{ID: 79, CharacterID: 1, TemplateID: 122, ItemType: domainitem.ItemTypeConsumable, SlotType: domainitem.SlotTypeBag, SlotIndex: 1, StackCount: 1}
	handler, ctx := buildItemTestHandler(t, &domainchar.Character{ID: 1, Name: "tester", Level: 50}, gift, card)
	for _, amount := range []float64{-1000, 0, 2} {
		if _, err := handler.UseIntimacyItem(ctx, []interface{}{"friend", amount, float64(32)}); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := handler.UseGoodCard(ctx, nil); err != nil {
		t.Fatal(err)
	}
	gifts, _ := carried(t, handler, ctx, 32)
	cards, _ := carried(t, handler, ctx, 122)
	if gifts != 5 || cards != 1 {
		t.Fatalf("gifts %d, cards %d", gifts, cards)
	}
}
