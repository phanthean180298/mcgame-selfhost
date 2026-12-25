// Crafting gives what it costs: a refused exchange spends nothing, and nothing is made for free.
package item

import (
	"encoding/json"
	"testing"
	"time"

	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	infrartmp "mcgame-server/internal/infrastructure/rtmp"
)

func loadTestTables(t *testing.T, handler *Handler, items []models.ItemTemplateTemplate, equipment []models.EquiptTemplateTemplate) {
	t.Helper()
	var itemRows, equipmentRows []json.RawMessage
	for _, row := range items {
		raw, _ := json.Marshal(row)
		itemRows = append(itemRows, raw)
	}
	for _, row := range equipment {
		raw, _ := json.Marshal(row)
		equipmentRows = append(equipmentRows, raw)
	}
	cache := handler.gameData.GetCache()
	if err := cache.LoadTable(models.TableItemTemplate, itemRows); err != nil {
		t.Fatal(err)
	}
	if err := cache.LoadTable(models.TableEquiptTemplate, equipmentRows); err != nil {
		t.Fatal(err)
	}
}

func bagStack(id int64, templateID, slot, count, color int) *domainitem.Item {
	return &domainitem.Item{
		ID: id, CharacterID: 1, TemplateID: templateID, ItemType: domainitem.ItemTypeMaterial,
		SlotType: domainitem.SlotTypeBag, SlotIndex: slot, StackCount: count, ColorCode: color,
	}
}

func TestComposeRefusals(t *testing.T) {
	banked := bagStack(10, 7, 0, 10, 1)
	banked.SlotType = domainitem.SlotTypeBank
	cases := map[string]struct {
		source  *domainitem.Item
		fullBag bool
		jewel   bool
	}{
		"orange material is the last colour": {source: bagStack(10, 7, 0, 10, 5)},
		"not a material":                     {source: bagStack(10, 8, 0, 10, 1)},
		"stack lies in the bank":             {source: banked},
		"last gem has no next one":           {source: bagStack(10, 60, 0, 10, 0), jewel: true},
		"full bag, material":                 {source: bagStack(10, 7, 0, 10, 1), fullBag: true},
		"full bag, gem":                      {source: bagStack(10, 9, 0, 10, 0), fullBag: true, jewel: true},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			items := []*domainitem.Item{tc.source}
			for slot := 1; tc.fullBag && slot < domainitem.DefaultBagSlots; slot++ {
				items = append(items, bagStack(int64(100+slot), 1000, slot, 1, 0))
			}
			handler, ctx := buildItemTestHandler(t, &domainchar.Character{ID: 1}, items...)
			loadTestTables(t, handler, []models.ItemTemplateTemplate{
				{ID: 7, Kind: 6, StackMax: 99}, {ID: 8, Kind: 5, StackMax: 99}, {ID: 1000, StackMax: 1},
				{ID: 9, Kind: 5, Type: 503, StackMax: 99, NextJewelTid: 14}, {ID: 14, Kind: 5, Type: 503, StackMax: 99},
				{ID: 60, Kind: 5, Type: 503, StackMax: 99},
			}, nil)

			call := handler.MaterialMixOne
			if tc.jewel {
				call = handler.JewelUpdateOne
			}
			resp, err := call(ctx, []interface{}{float64(5), float64(10), false})
			if err != nil {
				t.Fatal(err)
			}
			if flag, _ := resp.(map[string]interface{})["flag"].(bool); flag {
				t.Fatalf("composing succeeded: %v", resp)
			}
			left, err := handler.itemService.GetItemByID(ctx.Context, 1, 10)
			if err != nil || left.StackCount != 10 {
				t.Fatalf("source = %+v, %v; want 10 pieces left", left, err)
			}
		})
	}
}

func TestJewelUpdateAllSpendsWholeSetsAndGivesTheNextGem(t *testing.T) {
	handler, ctx := buildItemTestHandler(t, &domainchar.Character{ID: 1}, bagStack(10, 9, 0, 12, 0))
	loadTestTables(t, handler, []models.ItemTemplateTemplate{
		{ID: 9, Kind: 5, Type: 503, StackMax: 99, NextJewelTid: 14}, {ID: 14, Kind: 5, Type: 503, StackMax: 99},
	}, nil)

	if _, err := handler.JewelUpdateAll(ctx, []interface{}{float64(5), float64(10), false}); err != nil {
		t.Fatal(err)
	}

	if got := bagTotals(t, handler, ctx); got[9] != 2 || got[14] != 2 {
		t.Fatalf("bag = %v; want 2 old gems and 2 next gems", got)
	}
}

func TestNewMakeRefusals(t *testing.T) {
	cases := map[string]struct {
		equipment models.EquiptTemplateTemplate
		color     int
	}{
		"nothing is required":             {equipment: models.EquiptTemplateTemplate{ID: 50, Makable: 1, StackMax: 1}, color: 1},
		"not makable":                     {equipment: models.EquiptTemplateTemplate{ID: 50, RequireItem1: 7, RequireNum1: 1, StackMax: 1}, color: 1},
		"level 6 material at level 60":    {equipment: models.EquiptTemplateTemplate{ID: 50, Makable: 1, ReqLevel: 60, RequireItem1: 7, RequireNum1: 1, StackMax: 1}, color: 5},
		"one stack cannot pay both slots": {equipment: models.EquiptTemplateTemplate{ID: 50, Makable: 1, RequireItem1: 7, RequireNum1: 3, RequireItem2: 7, RequireNum2: 3, StackMax: 1}, color: 1},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			handler, ctx := buildItemTestHandler(t, &domainchar.Character{ID: 1}, bagStack(10, 7, 0, 5, tc.color))
			loadTestTables(t, handler, []models.ItemTemplateTemplate{{ID: 7, Kind: 6, StackMax: 99}}, []models.EquiptTemplateTemplate{tc.equipment})
			slot := map[string]interface{}{"idx": float64(10), "tempBagFlag": false}

			resp, err := handler.NewMake(ctx, []interface{}{map[string]interface{}{"1": slot, "2": slot}, float64(50)})
			if err != nil {
				t.Fatal(err)
			}

			if flag, _ := resp.(map[string]interface{})["flag"].(bool); flag {
				t.Fatal("equipment was made")
			}
			if got := bagTotals(t, handler, ctx); got[7] != 5 || got[50] != 0 {
				t.Fatalf("bag = %v; want the 5 materials only", got)
			}
		})
	}
}

func TestVIPAddsToPurpleMaterialRate(t *testing.T) {
	expires := time.Now().Add(time.Hour)
	cases := map[string]struct {
		vip   int
		color int
		want  float64
	}{
		"no VIP":                {vip: 0, color: 4, want: 30},
		"VIP 3 has no bonus":    {vip: 3, color: 4, want: 30},
		"VIP 9":                 {vip: 9, color: 4, want: 36},
		"VIP 9, lower material": {vip: 9, color: 3, want: 100},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			char := &domainchar.Character{ID: 1, VIPType: tc.vip, VIPExpiresAt: &expires}
			handler, ctx := buildItemTestHandler(t, char, bagStack(10, 7, 0, 5, tc.color))
			loadTestTables(t, handler, []models.ItemTemplateTemplate{{ID: 7, Kind: 6, StackMax: 99}}, nil)
			right, _ := json.Marshal(models.PmRightTemplate{ID: 8, Value4: 1, Value9: 6})
			if err := handler.gameData.GetCache().LoadTable(models.TablePmRight, []json.RawMessage{right}); err != nil {
				t.Fatal(err)
			}

			req, err := handler.readComposeRequest(ctx, []interface{}{float64(5), float64(10), false})
			if err != nil {
				t.Fatal(err)
			}
			product, ok := handler.materialProduct(ctx, req)
			if !ok || product.rate != tc.want || product.color != tc.color+1 {
				t.Fatalf("product = %+v, %v; want %v%%", product, ok, tc.want)
			}
		})
	}
}

func bagTotals(t *testing.T, handler *Handler, ctx *infrartmp.RPCContext) map[int]int {
	t.Helper()
	items, err := handler.itemService.GetInventory(ctx.Context, 1)
	if err != nil {
		t.Fatal(err)
	}
	totals := map[int]int{}
	for _, it := range items {
		totals[it.TemplateID] += it.StackCount
	}
	return totals
}
