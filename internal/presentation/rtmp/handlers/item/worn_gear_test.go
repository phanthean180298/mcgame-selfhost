// Work on gear that is worn, by the player or by a pet: it is taken where it is, and the stats follow what is worn now.
package item

import (
	"testing"

	appitem "mcgame-server/internal/application/item"
	apppet "mcgame-server/internal/application/pet"
	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/domain/rewardbook"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap/zaptest"
)

const wornTestDust = int64(30)

func wornSublimeCase(t *testing.T) (*gearCase, callbackRecorder) {
	t.Helper()
	gear := gearTestItem(domainitem.BestQuality, 0)
	gear.SlotType, gear.SlotIndex = domainitem.SlotTypeEquipped, 0
	gear.Properties["flag"] = ""
	char := &domainchar.Character{ID: 1, Name: "tester", Level: 90, BagSlotNum: 60, MoneyBind: 1000000}
	handler, ctx := buildItemTestHandler(t, char, gear, gearTestStack(wornTestDust, appitem.SublimeItemID, 1000, 0, true))
	loadGearTable(t, handler, models.TableEquiptTemplate, models.EquiptTemplateTemplate{Color: -1, ID: gearTestTpl, Kind: 3, Position: 1, ReqLevel: 70, MainProp1: 1, MainPropNum1: 100})
	rows := make([]models.SublimationTemplate, 0, 5)
	for level := int64(1); level <= 5; level++ {
		rows = append(rows, models.SublimationTemplate{ID: level, ItemNum1: 1, ItemNum2: 1, Rate: 100, Prop3: 1, PropNum3: float64(level * 10)})
	}
	loadGearTable(t, handler, (&models.SublimationTemplate{}).TableName(), rows...)
	sent := callbackRecorder{methods: map[string]int{}}
	ctx.Connection.SetTransport(sent)
	return &gearCase{handler: handler, ctx: ctx, char: char}, sent
}

func everySublimeSucceeds(t *testing.T) {
	t.Helper()
	t.Cleanup(func() { _ = rewardbook.Apply(nil) })
	sure := make([]rewardbook.Row, appitem.SublimeMaxLevel)
	for i := range sure {
		sure[i] = rewardbook.Row{"rate": 100}
	}
	if err := rewardbook.Apply(map[string][]rewardbook.Row{"rate_sublime": sure}); err != nil {
		t.Fatal(err)
	}
}

func TestWornGearIsSublimedWhereItIs(t *testing.T) {
	everySublimeSucceeds(t)
	c, sent := wornSublimeCase(t)
	stats := func() domainchar.EquipmentStatBonuses {
		return c.handler.itemService.AggregateEquipmentStats(c.ctx.Context, 1)
	}
	start, life := stats(), domainchar.EquipmentPropToStat(1)
	for level := 1; level <= 5; level++ {
		if c.call(t, c.handler.sublimeCall(false), float64(gearTestID), float64(wornTestDust), false)["itemId"] != float64(gearTestID) {
			t.Fatalf("level %d refused", level)
		}
		if got := stats().Flat[life] - start.Flat[life]; got != level*10 {
			t.Fatalf("level %d gives %d life, want %d", level, got, level*10)
		}
	}
	gear := c.item(gearTestID)
	if !gear.IsEquipped() || c.item(wornTestDust).StackCount != 995 || sent.methods["onUPP.property"] != 5 {
		t.Fatalf("place %v, dust %d, stats sent %d times", gear.SlotType, c.item(wornTestDust).StackCount, sent.methods["onUPP.property"])
	}
	if _, err := c.handler.itemService.UnequipItem(c.ctx.Context, 1, domainitem.EquipSlot(0)); err != nil {
		t.Fatal(err)
	}
	if got := stats().Flat[life]; got != 0 {
		t.Fatalf("taken off, the gear still gives %d life", got)
	}
	if _, err := c.handler.itemService.EquipItem(c.ctx.Context, 1, gearTestID, domainitem.EquipSlot(0)); err != nil {
		t.Fatal(err)
	}
	if got := stats().Flat[life] - start.Flat[life]; got != 50 {
		t.Fatalf("after taking off and on: %d life, want 50", got)
	}
}

func TestWornGearIsNotTakenApart(t *testing.T) {
	gear := gearTestItem(17, 0)
	gear.SlotType = domainitem.SlotTypeEquipped
	c := newGearCase(t, gear, 5)
	if answer, _ := c.handler.EquResolve(c.ctx, []interface{}{float64(gearTestID), testSecondaryPasswordMD5}); answer != nil || c.item(gearTestID) == nil {
		t.Fatalf("worn gear was taken apart: %v", answer)
	}
}

func TestPetGearIsRaisedOnlyAsFarAsThePetMayWear(t *testing.T) {
	for level, want := range map[int]bool{50: false, 60: true} {
		gear := gearTestItem(1, 0)
		gear.SlotType = domainitem.SlotTypePetEquipped
		char := &domainchar.Character{ID: 1, Level: 90, BagSlotNum: 60, MoneyBind: 1000000}
		handler, ctx := buildItemTestHandler(t, char, gear, gearTestStack(6, 2333, 10, 0, true))
		loadGearTable(t, handler, models.TableEquiptTemplate,
			models.EquiptTemplateTemplate{Color: -1, ID: gearTestTpl, Kind: 9, Position: 50, ReqLevel: 40, NextEquTid: gearTestNext, MainProp1: 1, MainPropNum1: 100},
			models.EquiptTemplateTemplate{Color: -1, ID: gearTestNext, Kind: 9, Position: 50, ReqLevel: 60, MainProp1: 1, MainPropNum1: 200})
		wearer := &domainpet.Pet{ID: 7, CharacterID: 1, Level: level}
		wearer.SetEquipmentItemID(1, gearTestID)
		pets := apppet.NewService(newRecoverPetTestRepo(wearer), zaptest.NewLogger(t))
		pets.SetGameDataManager(handler.gameData)
		handler.SetPetService(pets)
		sent := callbackRecorder{methods: map[string]int{}}
		ctx.Connection.SetTransport(sent)
		c := &gearCase{handler: handler, ctx: ctx, char: char}
		answer := c.call(t, handler.PetEquLevelUp, float64(gearTestID), float64(6))
		if answer["flag"] != want || (c.item(6).StackCount < 10) != want || (sent.methods["onRefreshPetProp"] == 1) != want {
			t.Errorf("pet of level %d: %v, items left %d, stats sent %d times", level, answer, c.item(6).StackCount, sent.methods["onRefreshPetProp"])
		}
	}
}
