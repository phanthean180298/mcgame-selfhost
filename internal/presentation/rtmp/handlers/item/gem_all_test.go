// Taking all gems out at once: all or none, for the price of taking each one out.
package item

import (
	"testing"

	domainitem "mcgame-server/internal/domain/item"
)

func (c *gearCase) looseGems(t *testing.T) int {
	t.Helper()
	items, err := c.handler.itemService.GetAllItems(c.ctx.Context, 1)
	if err != nil {
		t.Fatal(err)
	}
	count := 0
	for _, it := range items {
		if it.TemplateID == gearTestGem {
			count += it.StackCount
		}
	}
	return count
}

func twoGems() *domainitem.Item {
	gear := gearTestItem(12, 0)
	gear.Properties["t2"], gear.Properties["t3"] = gearTestGem, 0
	return gear
}

func TestAllGemsComeOutForThePriceOfEach(t *testing.T) {
	c := newGearCase(t, twoGems(), 5)
	answer := c.call(t, c.handler.JewelDelAll, float64(gearTestID))
	gear := c.item(gearTestID)
	if answer["flag"] != true || answer["num"] != 2 || c.char.GoldBind != 100-90 || c.looseGems(t) != 3 {
		t.Fatalf("answer %v, gold %d, gems %d", answer, c.char.GoldBind, c.looseGems(t))
	}
	if gear.Properties["t1"] != 0 || gear.Properties["t2"] != 0 || gear.Properties["t3"] != 0 {
		t.Fatalf("holes %v", gear.Properties)
	}
	if again := c.call(t, c.handler.JewelDelAll, float64(gearTestID)); again["flag"] != false || c.char.GoldBind != 10 || c.looseGems(t) != 3 {
		t.Fatalf("a second call did something: %v", again)
	}
}

func TestNoGemComesOutWhenGoldIsShort(t *testing.T) {
	c := newGearCase(t, twoGems(), 5)
	c.char.GoldBind = 89
	answer := c.call(t, c.handler.JewelDelAll, float64(gearTestID))
	if answer["flag"] != false || answer["refused"] != jewelRefusedGold || c.char.GoldBind != 89 || c.looseGems(t) != 1 || c.item(gearTestID).Properties["t1"] != gearTestGem {
		t.Fatalf("answer %v, gold %d, gems %d", answer, c.char.GoldBind, c.looseGems(t))
	}
}

func TestNoGemComesOutWhenOnlyOneHasRoom(t *testing.T) {
	c := newGearCase(t, twoGems(), 5)
	c.char.BagSlotNum = 1
	const free = 3
	for slot := range 400 {
		if slot != free {
			_, _ = c.handler.itemService.AddItemWithBindAndColorAtSlot(c.ctx.Context, 1, gearTestTpl, domainitem.ItemTypeEquipment, 1, false, 1, domainitem.SlotTypeBag, slot)
		}
	}
	if slot, err := c.handler.itemService.FirstFreeSlot(c.ctx.Context, 1, domainitem.SlotTypeBag); err != nil || slot != free {
		t.Fatalf("one free slot was wanted: %d %v", slot, err)
	}
	answer := c.call(t, c.handler.JewelDelAll, float64(gearTestID))
	if answer["flag"] != false || answer["refused"] != jewelRefusedBag || c.char.GoldBind != 100 || c.looseGems(t) != 1 || c.item(gearTestID).Properties["t2"] != gearTestGem {
		t.Fatalf("answer %v, gold %d, gems %d", answer, c.char.GoldBind, c.looseGems(t))
	}
}
