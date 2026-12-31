// Equipment panel calls: who may use them, what they cost, and what stays on the item.
package item

import (
	"context"
	"encoding/json"
	"strconv"
	"testing"

	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	infrartmp "mcgame-server/internal/infrastructure/rtmp"
)

const (
	gearTestID   = int64(100)
	gearTestTpl  = 9001
	gearTestNext = 9002
	gearTestGem  = 55
)

type gearCase struct {
	handler *Handler
	ctx     *infrartmp.RPCContext
	char    *domainchar.Character
}

func gearTestItem(quality, star int) *domainitem.Item {
	return &domainitem.Item{
		ID: gearTestID, CharacterID: 1, TemplateID: gearTestTpl, ItemType: domainitem.ItemTypeEquipment, StackCount: 1,
		IsBound: true, StarLevel: star, ColorCode: domainitem.EquipmentColorCodeFromQuality(quality),
		Properties: map[string]interface{}{
			"q": quality, "quality": quality, "preNameType": domainitem.EquipmentPrefixTypeFromQuality(quality), "upgradeNum": star,
			"t1": gearTestGem, "t2": 0, "maker": "An", "flag": "3|1|0", "flag2": "lines", "activeProp": 3, "activePropNum": 4, "element": 2,
		},
	}
}

func gearTestStack(id int64, templateID, count, level int, bound bool) *domainitem.Item {
	return &domainitem.Item{
		ID: id, CharacterID: 1, TemplateID: templateID, ItemType: domainitem.ItemTypeMaterial, SlotIndex: int(id), StackCount: count,
		IsBound: bound, Properties: map[string]interface{}{"level": level},
	}
}

func newGearCase(t *testing.T, gear *domainitem.Item, materialLevel int) *gearCase {
	t.Helper()
	char := &domainchar.Character{ID: 1, Name: "tester", Level: 90, BagSlotNum: 60, MoneyBind: 1000000, GoldBind: 100}
	items := []*domainitem.Item{gear, gearTestStack(5, 5, 50, 1, true), gearTestStack(6, 1660, 10, 0, true), gearTestStack(7, gearTestGem, 1, 0, true)}
	for i := 1; i <= 3; i++ {
		items = append(items, gearTestStack(int64(10+i), 10+i, 4, materialLevel, true))
	}
	handler, ctx := buildItemTestHandler(t, char, items...)
	tpl := models.EquiptTemplateTemplate{
		Color: -1, ID: gearTestTpl, Name: "Giap", Kind: 3, Position: 1, ReqLevel: 70, NextEquTid: gearTestNext, EndureMax: 100, BindPropNum: 10,
		MainProp1: 1, MainPropNum1: 100, ActivePropType: 3, ActivePropNum: 4,
		RequireItem1: 11, RequireNum1: 2, RequireItem2: 12, RequireNum2: 2, RequireItem3: 13, RequireNum3: 2,
	}
	next := tpl
	next.ID, next.ReqLevel, next.EndureMax, next.MainPropNum1, next.NextEquTid = gearTestNext, 80, 150, 200, 0
	loadGearTable(t, handler, models.TableEquiptTemplate, tpl, next)
	loadGearTable(t, handler, models.TableItemTemplate, models.ItemTemplateTemplate{ID: gearTestGem, Type: jewelItemType, Gold: 225})
	return &gearCase{handler: handler, ctx: ctx, char: char}
}

func loadGearTable[T any](t *testing.T, handler *Handler, table string, rows ...T) {
	t.Helper()
	raw := make([]json.RawMessage, len(rows))
	for i, row := range rows {
		data, err := json.Marshal(row)
		if err != nil {
			t.Fatal(err)
		}
		raw[i] = data
	}
	if err := handler.gameData.GetCache().LoadTable(table, raw); err != nil {
		t.Fatal(err)
	}
}

func (c *gearCase) item(id int64) *domainitem.Item {
	it, err := c.handler.itemService.GetItemByID(context.Background(), 1, id)
	if err != nil {
		return nil
	}
	return it
}

func (c *gearCase) call(t *testing.T, rpc func(*infrartmp.RPCContext, []interface{}) (interface{}, error), args ...interface{}) map[string]interface{} {
	t.Helper()
	answer, err := rpc(c.ctx, args)
	if err != nil {
		t.Fatal(err)
	}
	result, _ := answer.(map[string]interface{})
	return result
}

func gearRequest() map[string]interface{} {
	request := map[string]interface{}{"e": float64(gearTestID)}
	for i := 1; i <= 3; i++ {
		request["i"+strconv.Itoa(i)] = map[string]interface{}{"idx": float64(10 + i), "flag": false}
	}
	return request
}

func mustKeepGear(t *testing.T, it *domainitem.Item) {
	t.Helper()
	p := it.Properties
	if p["t1"] != gearTestGem || p["t2"] != 0 || p["maker"] != "An" || p["flag"] != "3|1|0" || p["flag2"] != "lines" || !it.IsBound {
		t.Fatalf("something was lost: %+v", p)
	}
}

func TestChangeLevelKeepsTheItem(t *testing.T) {
	c := newGearCase(t, gearTestItem(12, 7), 4)
	if c.call(t, c.handler.ChangeLevel, gearRequest())["f"] != true {
		t.Fatal("refused")
	}
	it := c.item(gearTestID)
	mustKeepGear(t, it)
	if q := gearQuality(it); it.TemplateID != gearTestNext || it.StarLevel != 6 || q < 11 || q > 15 || *it.Durability != 150 {
		t.Fatalf("wrong result: %+v", it)
	}
	if c.char.MoneyBind != 1000000-80*80*10 || c.item(11).StackCount != 2 {
		t.Fatalf("wrong price: %d %d", c.char.MoneyBind, c.item(11).StackCount)
	}
}

func TestChangeLevelRefusesWithoutTakingAnything(t *testing.T) {
	loose, worn := gearTestItem(12, 0), gearTestItem(12, 0)
	loose.IsBound = false
	worn.SlotType = domainitem.SlotTypeEquipped
	for name, c := range map[string]*gearCase{
		"not bound":              newGearCase(t, loose, 4),
		"blue":                   newGearCase(t, gearTestItem(10, 0), 4),
		"orange, level 4":        newGearCase(t, gearTestItem(17, 0), 4),
		"worn, level too low":    newGearCase(t, worn, 4),
		"materials of a level 3": newGearCase(t, gearTestItem(12, 0), 3),
	} {
		c.char.Level = 75
		if c.call(t, c.handler.ChangeLevel, gearRequest())["f"] != false || c.char.MoneyBind != 1000000 || c.item(11).StackCount != 4 || c.item(gearTestID).TemplateID != gearTestTpl {
			t.Errorf("%s: went through or was charged", name)
		}
	}
}

func TestChangePrefixIsPaidForTheOffer(t *testing.T) {
	c := newGearCase(t, gearTestItem(12, 4), 5)
	offer := c.call(t, c.handler.ChangePrefix, gearRequest())
	if offer["f"] != true || c.char.MoneyBind != 1000000-70*70*10 || c.item(11).StackCount != 2 {
		t.Fatalf("offer not paid: %v %d", offer["f"], c.char.MoneyBind)
	}
	if it := c.item(gearTestID); gearQuality(it) != 12 || it.StarLevel != 4 {
		t.Fatal("changed before the player agreed")
	}
	if c.call(t, c.handler.SureChangePrefix, float64(1))["f"] != true {
		t.Fatal("refused")
	}
	it, shown := c.item(gearTestID), offer["equIns"].(map[string]interface{})
	mustKeepGear(t, it)
	if gearQuality(it) != 15 || it.StarLevel != 3 || shown["mainPropNum1"] != it.Properties["mainPropNum1"] || shown["element"] != it.Properties["element"] {
		t.Fatalf("not the offer: %+v", it)
	}
	if c.call(t, c.handler.SureChangePrefix, float64(1))["f"] != false {
		t.Fatal("one offer used twice")
	}
}

func TestChangePrefixRefusesLevelFour(t *testing.T) {
	c := newGearCase(t, gearTestItem(12, 4), 4)
	if c.call(t, c.handler.ChangePrefix, gearRequest())["f"] != false || c.char.MoneyBind != 1000000 {
		t.Fatal("level 4 materials taken")
	}
}

func TestChangeSoulPartNeverLowers(t *testing.T) {
	c := newGearCase(t, gearTestItem(15, 0), 5)
	last := 4
	for range 5 {
		if c.call(t, c.handler.ChangeSoul, float64(gearTestID), float64(6), float64(2))["f"] != true {
			t.Fatal("refused")
		}
		soul := c.item(gearTestID).Properties
		got := changeSoulPropertyInt(soul["activePropNum"])
		if got < last || got > 6 || changeSoulPropertyInt(soul["activeProp"]) != 3 {
			t.Fatalf("soul went from %d to %d, kind %v", last, got, soul["activeProp"])
		}
		last = got
	}
	plain := newGearCase(t, gearTestItem(14, 0), 5)
	if plain.call(t, plain.handler.ChangeSoul, float64(gearTestID), float64(6), float64(1))["f"] != false {
		t.Fatal("soul of a lower quality changed")
	}
}

func TestChangeBindAndElementNeedLevelFive(t *testing.T) {
	for level, want := range map[int]bool{4: false, 5: true} {
		c := newGearCase(t, gearTestItem(15, 0), level)
		if c.call(t, c.handler.ChangeBind, float64(gearTestID), float64(12), false)["f"] != want || c.call(t, c.handler.ChangeElement, float64(gearTestID), float64(11), false)["f"] != want {
			t.Errorf("material level %d", level)
		}
	}
	c := newGearCase(t, gearTestItem(15, 0), 5)
	for range 40 {
		one, two := c.handler.itemService.RollEquipmentBind(gearTestTpl, 20)
		if one < 0 || two < 0 || one > 35 || two > 35 {
			t.Fatalf("out of range: %d %d", one, two)
		}
	}
}

func TestStarBindsTheGear(t *testing.T) {
	gear := gearTestItem(12, 0)
	gear.IsBound = false
	c := newGearCase(t, gear, 5)
	c.call(t, c.handler.StarOne, float64(5), float64(gearTestID), float64(5))
	if it := c.item(gearTestID); it.StarLevel != 1 || !it.IsBound || c.item(5).StackCount != 45 {
		t.Fatalf("wrong star: %+v", it)
	}
}

func TestStarAllStopsAtTheTarget(t *testing.T) {
	c := newGearCase(t, gearTestItem(12, 0), 5)
	c.call(t, c.handler.StarAll, float64(5), float64(gearTestID), float64(2), float64(5))
	if it := c.item(gearTestID); it.StarLevel != 2 || c.item(5).StackCount != 40 {
		t.Fatalf("star %d, stones %d", it.StarLevel, c.item(5).StackCount)
	}
}

func TestStarAtTheTargetIsAnsweredForFree(t *testing.T) {
	c := newGearCase(t, gearTestItem(12, 4), 5)
	answer := c.call(t, c.handler.StarAll, float64(5), float64(gearTestID), float64(4), float64(5))
	if answer == nil || answer["starNum"] != 4 || answer["flag"] != false || answer["num"] != float64(50) || c.item(5).StackCount != 50 {
		t.Fatalf("answer %+v, stones %d", answer, c.item(5).StackCount)
	}
}

func TestGemBindsAndRemovalCostsGold(t *testing.T) {
	gear := gearTestItem(12, 0)
	gear.IsBound = false
	c := newGearCase(t, gear, 5)
	count, err := c.handler.JewelSet(c.ctx, []interface{}{float64(gearTestID), map[string]interface{}{"2": map[string]interface{}{"idx": float64(7), "tempBagFlag": false}}})
	if it := c.item(gearTestID); err != nil || count != 1 || it.Properties["t2"] != gearTestGem || !it.IsBound || c.item(7) != nil {
		t.Fatalf("gem not set: %v %v", count, err)
	}
	removed, _ := c.handler.JewelDel(c.ctx, []interface{}{float64(gearTestID), float64(2)})
	if removed != true || c.char.GoldBind != 100-45 || c.char.MoneyBind != 1000000 || c.item(gearTestID).Properties["t2"] != 0 {
		t.Fatalf("removal: %v, gold %d", removed, c.char.GoldBind)
	}
}

func TestGemStaysWhenTheBagIsFull(t *testing.T) {
	c := newGearCase(t, gearTestItem(12, 0), 5)
	c.char.BagSlotNum = 1
	for slot := range 400 {
		_, _ = c.handler.itemService.AddItemWithBindAndColorAtSlot(c.ctx.Context, 1, gearTestTpl, domainitem.ItemTypeEquipment, 1, false, 1, domainitem.SlotTypeBag, slot)
	}
	removed, _ := c.handler.JewelDel(c.ctx, []interface{}{float64(gearTestID), float64(1)})
	if removed != false || c.char.GoldBind != 100 || c.item(gearTestID).Properties["t1"] != gearTestGem {
		t.Fatalf("gem lost or paid for with a full bag: %v, gold %d, gem %v", removed, c.char.GoldBind, c.item(gearTestID).Properties["t1"])
	}
}

func TestResolveGivesTheRecipeMaterials(t *testing.T) {
	for quality, want := range map[int]int{0: -1, 1: 0, 5: 0, 6: 1, 10: 1, 11: 2, 14: 2, 15: 3, 16: 4, 20: 4} {
		c := newGearCase(t, gearTestItem(quality, 0), 1)
		answer, _ := c.handler.EquResolve(c.ctx, []interface{}{float64(gearTestID), testSecondaryPasswordMD5})
		if want < 0 {
			if answer != nil || c.item(gearTestID) == nil {
				t.Error("white gear taken apart")
			}
			continue
		}
		items, _ := c.handler.itemService.GetAllItems(c.ctx.Context, 1)
		found := 0
		for _, it := range items {
			if it.TemplateID >= 11 && it.TemplateID <= 13 && it.ColorCode == want && it.IsBound {
				found++
			}
		}
		if answer != true || c.item(gearTestID) != nil || found < 3 {
			t.Errorf("quality %d: %v, %d stacks", quality, answer, found)
		}
	}
}

func TestChangeNameTakesTheChosenSilver(t *testing.T) {
	for level, want := range map[int]bool{3: false, 4: true} {
		c := newGearCase(t, gearTestItem(12, 0), level)
		if c.call(t, c.handler.ChangeName, float64(gearTestID), float64(13), false)["f"] != want {
			t.Errorf("material level %d", level)
		}
		if want && (c.item(gearTestID).Properties["maker"] != "tester" || c.char.MoneyBind != 990000 || c.item(13).StackCount != 3) {
			t.Errorf("signature: %+v, silver %d", c.item(gearTestID).Properties["maker"], c.char.MoneyBind)
		}
	}
}

func TestPanelRefusesGearTheClientDoesNotTake(t *testing.T) {
	bank := gearTestItem(17, 0)
	bank.SlotType = domainitem.SlotTypeBank
	costume := models.EquiptTemplateTemplate{Color: -1, ID: gearTestTpl, Kind: 11, RequireItem1: 11, RequireNum1: 2}
	flyer, common := costume, costume
	flyer.Kind, common.Kind = 10, 3
	for name, test := range map[string]struct {
		gear *domainitem.Item
		tpl  models.EquiptTemplateTemplate
	}{"costume": {gearTestItem(17, 0), costume}, "flyer": {gearTestItem(17, 0), flyer}, "in the bank": {bank, common}} {
		c := newGearCase(t, test.gear, 5)
		loadGearTable(t, c.handler, models.TableEquiptTemplate, test.tpl)
		loadGearTable(t, c.handler, models.TableItemTemplate, models.ItemTemplateTemplate{ID: gearTestGem, Type: jewelItemType}, models.ItemTemplateTemplate{ID: 5, Type: 600})
		set, _ := c.handler.JewelSet(c.ctx, []interface{}{float64(gearTestID), map[string]interface{}{"2": map[string]interface{}{"idx": float64(7), "tempBagFlag": false}}})
		star, _ := c.handler.StarOne(c.ctx, []interface{}{float64(5), float64(gearTestID), float64(5)})
		dug := c.call(t, c.handler.HoleDig, float64(5), float64(gearTestID))
		apart, _ := c.handler.EquResolve(c.ctx, []interface{}{float64(gearTestID), testSecondaryPasswordMD5})
		if set != 0 || star != nil || dug["flag"] != false || apart != nil || c.item(gearTestID) == nil || c.item(5).StackCount != 50 || c.item(7) == nil {
			t.Errorf("%s: gem %v, star %v, hole %v, apart %v", name, set, star, dug, apart)
		}
	}
}

func TestResolveKeepsGearWithoutARecipe(t *testing.T) {
	c := newGearCase(t, gearTestItem(12, 0), 5)
	loadGearTable(t, c.handler, models.TableEquiptTemplate, models.EquiptTemplateTemplate{Color: -1, ID: gearTestTpl, Kind: 12})
	if answer, _ := c.handler.EquResolve(c.ctx, []interface{}{float64(gearTestID), testSecondaryPasswordMD5}); answer != nil || c.item(gearTestID) == nil {
		t.Fatalf("gear without a recipe vanished: %v", answer)
	}
}

func TestPetGearMustBeBound(t *testing.T) {
	for _, bound := range []bool{false, true} {
		gear := gearTestItem(1, 0)
		gear.IsBound = bound
		char := &domainchar.Character{ID: 1, Level: 90, BagSlotNum: 60, MoneyBind: 1000000}
		handler, ctx := buildItemTestHandler(t, char, gear, gearTestStack(5, 2334, 50, 0, true), gearTestStack(6, 2333, 10, 0, true))
		c := &gearCase{handler: handler, ctx: ctx, char: char}
		next := models.EquiptTemplateTemplate{Color: -1, ID: gearTestNext, Kind: 9, ReqLevel: 60, MainProp1: 1, MainPropNum1: 200}
		loadGearTable(t, c.handler, models.TableEquiptTemplate, models.EquiptTemplateTemplate{Color: -1, ID: gearTestTpl, Kind: 9, ReqLevel: 40, NextEquTid: gearTestNext, MainProp1: 1, MainPropNum1: 100}, next)
		colour := c.call(t, c.handler.PetEquModColor, float64(gearTestID), float64(5))
		level := c.call(t, c.handler.PetEquLevelUp, float64(gearTestID), float64(6))
		if level["flag"] != bound || (colour["num"] != 0) != bound || (c.item(5).StackCount == 50) == bound {
			t.Errorf("bound %v: level %v, colour %v, stones %d", bound, level, colour, c.item(5).StackCount)
		}
	}
}
