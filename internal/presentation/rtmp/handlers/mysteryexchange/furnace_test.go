// Open-sourced by BaoLT

package mysteryexchange

import (
	"context"
	"errors"
	"testing"

	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

type fakeRates []*models.RecyclingTemplate

func (r fakeRates) GetRecyclings() []*models.RecyclingTemplate { return r }

func (r fakeRates) GetItem(id int) *models.ItemTemplateTemplate {
	if id != 3315 {
		return nil
	}
	return &models.ItemTemplateTemplate{Color: 1}
}

func furnace() *Handler {
	h := NewHandler(nil, zap.NewNop())
	h.SetRates(fakeRates{
		{Type: 1, ItemID: 3315, Color: 1, Value: 20},
		{Type: 2, ItemID: -1, Color: -1, Value: 200},
		{Type: 3, ItemID: -1, Color: -1, Value: 10},
		{Type: 5, ItemID: -1, Color: -1, Value: 1},
	}, nil)
	return h
}

func TestMeltableAcceptsOnlyListedBagItems(t *testing.T) {
	h := furnace()
	inventory := []*domainitem.Item{
		{ID: 1, TemplateID: 3315, ColorCode: 1, StackCount: 3},
		{ID: 2, TemplateID: 3315, ColorCode: 2, StackCount: 1},
		{ID: 3, TemplateID: 3315, ColorCode: 1, StackCount: 1, SlotType: domainitem.SlotTypeBank},
	}
	if items, err := h.meltable(inventory, []int64{1}); err != nil || len(items) != 1 {
		t.Fatalf("listed item refused: %v", err)
	}
	for _, id := range []int64{2, 3, 99} {
		if _, err := h.meltable(inventory, []int64{id}); !errors.Is(err, errNotMeltable) {
			t.Fatalf("item %d must be refused, got %v", id, err)
		}
	}
}

func TestMeltScoresTakesBalanceAtTableRate(t *testing.T) {
	h := furnace()
	char := &domainchar.Character{ID: 1}
	if err := char.AddCurrency(domainchar.CurrencyStoneSealPoint, 5); err != nil {
		t.Fatal(err)
	}
	ctx := &rtmp.RPCContext{Context: context.Background()}
	if _, _, err := h.meltScores(ctx, char, []scoreEntry{{2, 6}}); !errors.Is(err, errScoreShort) {
		t.Fatalf("more than owned must be refused, got %v", err)
	}
	left, crystals, err := h.meltScores(ctx, char, []scoreEntry{{2, 3}, {3, 0}})
	if err != nil || crystals != 600 || left["stoneSealPoint"] != 2 {
		t.Fatalf("got left %v crystals %d err %v", left, crystals, err)
	}
}

func TestMeltScoresRefusalTakesNothing(t *testing.T) {
	h := furnace()
	char := &domainchar.Character{ID: 1}
	if err := char.AddCurrency(domainchar.CurrencyStoneSealPoint, 5); err != nil {
		t.Fatal(err)
	}
	ctx := &rtmp.RPCContext{Context: context.Background()}
	for name, entries := range map[string][]scoreEntry{
		"second balance short":     {{2, 3}, {3, 1}},
		"same balance named twice": {{2, 3}, {2, 3}},
		"medals not ready":         {{2, 3}, {5, 1}},
	} {
		if _, _, err := h.meltScores(ctx, char, entries); err == nil {
			t.Fatalf("%s: must be refused", name)
		}
		if owned, _ := char.GetGameCurrencyTotal(domainchar.CurrencyStoneSealPoint); owned != 5 {
			t.Fatalf("%s: balance %d, want 5", name, owned)
		}
	}
}

func TestAnItemStoredWithoutQualityMeltsByItsTemplate(t *testing.T) {
	h := furnace()
	if worth := h.worthOf(&domainitem.Item{TemplateID: 3315}); worth != 20 {
		t.Fatalf("worth %d, want 20", worth)
	}
	if worth := h.worthOf(&domainitem.Item{TemplateID: 3316}); worth != 0 {
		t.Fatalf("worth %d, want 0", worth)
	}
}
