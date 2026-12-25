package item

import (
	"context"
	"testing"

	domainitem "mcgame-server/internal/domain/item"

	"go.uber.org/zap"
)

func TestEmptySideBag_MovesEverythingButASwapUnderWay(t *testing.T) {
	repo := newItemServiceTestRepo()
	for id, place := range map[int64]int{1: 0, 2: 101, 3: -5} {
		if err := repo.Create(context.Background(), &domainitem.Item{ID: id, CharacterID: 1, ItemType: domainitem.ItemTypeMaterial, SlotType: domainitem.SlotTypeTempBag, SlotIndex: place, StackCount: 1}); err != nil {
			t.Fatal(err)
		}
	}
	svc := NewService(repo, zap.NewNop())
	if err := svc.EmptySideBag(context.Background(), 1); err != nil {
		t.Fatal(err)
	}
	inBag, _ := repo.FindByCharacterAndSlotType(context.Background(), 1, domainitem.SlotTypeBag)
	left, _ := repo.FindByCharacterAndSlotType(context.Background(), 1, domainitem.SlotTypeTempBag)
	if len(inBag) != 2 || inBag[0].SlotIndex == inBag[1].SlotIndex || len(left) != 1 || left[0].SlotIndex != -5 {
		t.Fatalf("bag %d, side bag %d", len(inBag), len(left))
	}
}
