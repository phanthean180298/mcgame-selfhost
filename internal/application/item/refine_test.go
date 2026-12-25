// Equipment panel rules: quality by material level, stars, and changing worn gear with a full bag.
package item

import (
	"context"
	"testing"

	domainitem "mcgame-server/internal/domain/item"
)

func TestRefineQuality(t *testing.T) {
	last := func(n int) int { return n - 1 }
	for name, c := range map[string]struct {
		kind                    RefineKind
		material, quality, need int
		want, loss              int
		ok                      bool
	}{
		"next level, 4":                {RefineNextLevel, 4, 11, 50, 15, 1, true},
		"next level, 4, orange":        {RefineNextLevel, 4, 16, 50, 0, 0, false},
		"next level, 5":                {RefineNextLevel, 5, 11, 50, 15, 0, true},
		"next level, 5, orange":        {RefineNextLevel, 5, 17, 50, 17, 0, true},
		"next level, 6":                {RefineNextLevel, 6, 11, 61, 20, 0, true},
		"next level, 6, below 61":      {RefineNextLevel, 6, 11, 60, 0, 0, false},
		"next level, blue":             {RefineNextLevel, 5, 10, 50, 0, 0, false},
		"new quality, 4":               {RefineNewQuality, 4, 11, 50, 0, 0, false},
		"new quality, 5":               {RefineNewQuality, 5, 11, 50, 15, 1, true},
		"new quality, 6, best orange":  {RefineNewQuality, 6, 20, 70, 20, 0, true},
		"new quality, unknown materal": {RefineNewQuality, 7, 11, 70, 0, 0, false},
	} {
		got, loss, ok := RefineQuality(c.kind, c.material, c.quality, c.need, last)
		if got != c.want || loss != c.loss || ok != c.ok {
			t.Errorf("%s: %d %d %v", name, got, loss, ok)
		}
	}
	first := func(int) int { return 0 }
	if got, _, _ := RefineQuality(RefineNewQuality, 6, 20, 70, first); got != 20 {
		t.Errorf("best orange fell to %d", got)
	}
}

func TestStarRate(t *testing.T) {
	for _, c := range []struct {
		star, stones int
		lucky        bool
		want         int
	}{{0, 5, false, 100}, {2, 5, false, 90}, {7, 5, false, 30}, {7, 5, true, 45}, {2, 1, false, 18}, {10, 5, false, 0}, {0, 0, false, 0}} {
		if got := StarRate(c.star, c.stones, c.lucky); got != c.want {
			t.Errorf("%+v: %d", c, got)
		}
	}
	if StarAfterTry(7, false) != 7 || StarAfterTry(8, false) != 0 || StarAfterTry(9, true) != 10 {
		t.Error("wrong star after a try")
	}
}

func TestWornGearChangesPlaceWithTheNewOne(t *testing.T) {
	service, repo := wearService(t)
	ctx := context.Background()
	repo.items[12].SlotType, repo.items[12].SlotIndex = domainitem.SlotTypeEquipped, 7
	displaced, err := service.EquipItem(ctx, 9, 11, -1)
	if err != nil || displaced == nil || displaced.SlotIndex != 11 || repo.items[12].SlotIndex != 11 || repo.items[11].SlotIndex != 7 {
		t.Fatalf("no swap: %v %+v %+v", err, repo.items[11], repo.items[12])
	}
	repo.items[12].SlotType = domainitem.SlotTypeBank
	if _, err := service.EquipItem(ctx, 9, 12, -1); err == nil {
		t.Fatal("gear worn straight from the bank")
	}
}
