package item

import (
	"context"
	"testing"

	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

func qualityTestService(t *testing.T, tpl models.EquiptTemplateTemplate) *Service {
	t.Helper()
	svc := NewService(newItemServiceTestRepo(), zap.NewNop())
	manager := gamedata.NewManager(nil, zap.NewNop())
	loadEquipmentTemplate(t, manager, tpl)
	svc.SetGameDataManager(manager)
	return svc
}

func TestWingOfAColorHasItsColorAndAFittingPrefix(t *testing.T) {
	svc := qualityTestService(t, models.EquiptTemplateTemplate{ID: 1676, Kind: 13, Color: -1, MainProp1: 1, MainPropNum1: 100, EndureMax: 1})
	for range 30 {
		it, err := svc.AddEquipmentOfColor(context.Background(), 1, 1676, 2, true)
		if err != nil {
			t.Fatal(err)
		}
		quality, prefix := it.Properties["q"].(int), it.Properties["preNameType"].(int)
		if it.Properties["color"] != "2" || it.ColorCode != 3 || quality < 6 || quality > 10 || prefix != quality-5 {
			t.Fatalf("wing %+v", it)
		}
		if num := it.Properties["mainPropNum1"].(int); num < 125 || num > 150 {
			t.Fatalf("stat %d", num)
		}
	}
}

func TestEquipmentWithItsOwnColorKeepsItWithoutPrefix(t *testing.T) {
	svc := qualityTestService(t, models.EquiptTemplateTemplate{ID: 1431, Kind: 11, Color: 2, EndureMax: 1})
	added, err := svc.AddItemWithBindAndColor(context.Background(), 1, 1431, item.ItemTypeEquipment, 1, true, 5)
	if err != nil {
		t.Fatal(err)
	}
	it, err := svc.ApplyEquipmentAwardAttributes(context.Background(), added.ID, 20, 5)
	if err != nil {
		t.Fatal(err)
	}
	if it.ColorCode != 3 || it.Properties["preNameType"] != 0 {
		t.Fatalf("got colour %d, prefix %v", it.ColorCode, it.Properties["preNameType"])
	}
}

func TestSoulElementAndLockedStatsNeedTheirQuality(t *testing.T) {
	tpl := models.EquiptTemplateTemplate{ID: 9, Kind: 1, Color: -1, MainProp1: 1, MainPropNum1: 100, BindPropNum: 100, EndureMax: 1}
	for quality, want := range map[int][2]bool{4: {false, false}, 5: {true, false}, 14: {true, false}, 15: {true, true}, 20: {true, true}} {
		svc := qualityTestService(t, tpl)
		added, err := svc.AddItemWithBind(context.Background(), 1, 9, item.ItemTypeEquipment, 1, true)
		if err != nil {
			t.Fatal(err)
		}
		it, err := svc.UpdateEquipmentQuality(context.Background(), added.ID, quality)
		if err != nil {
			t.Fatal(err)
		}
		if got := [2]bool{toIntValue(it.Properties["element"]) > 0, toIntValue(it.Properties["activeProp"]) > 0}; got != want {
			t.Errorf("quality %d: element and soul %v, want %v", quality, got, want)
		}
		if quality < item.BindFromQuality && toIntValue(it.Properties["bindMainPropNum1"]) != 0 {
			t.Errorf("quality %d has locked stats", quality)
		}
	}
}
