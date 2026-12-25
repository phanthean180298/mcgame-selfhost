package item

import (
	"testing"
	"time"
)

func TestSplitOffKeepsWhatThePileIs(t *testing.T) {
	pile := NewItem(1, 16, ItemTypeMaterial, SlotTypeBag, 0)
	pile.StackCount, pile.IsBound, pile.ColorCode = 9, true, 4
	part := pile.SplitOff(SlotTypeBag, 3, 2)
	if part.ColorCode != 4 || !part.IsBound || part.StackCount != 2 || part.SlotIndex != 3 || !part.CanStack(pile) {
		t.Fatalf("part %+v", part)
	}
	charm := NewItem(1, 1363, ItemTypeConsumable, SlotTypeBag, 0)
	charm.Properties[timedEndKey] = "1000"
	if end := charm.SplitOff(SlotTypeBag, 1, 1).TimedEnd(); !end.Equal(time.UnixMilli(1000)) {
		t.Fatalf("a split charm ends at %v", end)
	}
	if charm.CanStack(NewItem(1, 1363, ItemTypeConsumable, SlotTypeBag, 1)) {
		t.Fatal("charms with different ends must not become one pile")
	}
}
