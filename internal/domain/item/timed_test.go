package item

import (
	"testing"
	"time"
)

func TestTimedItem_CarriesItsEnd(t *testing.T) {
	charm := NewItem(1, 1515, ItemTypeConsumable, SlotTypeBag, 0)
	week := 7 * 24 * time.Hour
	if !charm.IsTimed() || charm.IsTimeOver(time.Now().Add(week-time.Hour)) || !charm.IsTimeOver(time.Now().Add(week+time.Hour)) {
		t.Fatalf("end %v", charm.TimedEnd())
	}
	if charm.ToDTO()["t"] == nil {
		t.Fatal("the client is not told the end")
	}
	charm.CreatedAt = time.Now().Add(week)
	if !charm.IsTimeOver(time.Now().Add(week + time.Hour)) {
		t.Fatal("a later row date starts the time again")
	}
}

func TestTimedItem_WithoutAnEndCountsFromItsRow(t *testing.T) {
	charm := &Item{TemplateID: 2948, ItemType: ItemTypeConsumable, CreatedAt: time.Now().Add(-2 * time.Hour)}
	if !charm.IsTimeOver(time.Now()) {
		t.Fatal("still valid")
	}
}

func TestTimedItem_GearAndPlainCharmsHaveNone(t *testing.T) {
	if NewItem(1, 1036, ItemTypeConsumable, SlotTypeBag, 0).IsTimed() || NewItem(1, 1515, ItemTypeEquipment, SlotTypeBag, 0).IsTimed() {
		t.Fatal("timed")
	}
}
