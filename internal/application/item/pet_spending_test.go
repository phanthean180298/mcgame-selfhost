// Which stacks are used up for a pet, and whether a locked one was among them.
package item

import (
	"context"
	"testing"

	domainitem "mcgame-server/internal/domain/item"

	"go.uber.org/zap"
)

func TestConsumeCarriedItemsForPet(t *testing.T) {
	for _, tc := range []struct {
		name                     string
		petBound                 bool
		locked, free, count      int
		wantLockedSpent, wantErr bool
		wantLocked, wantFree     int
	}{
		{"free pet, enough free items", false, 3, 3, 3, false, false, 3, 0},
		{"free pet, too few free items", false, 3, 2, 3, true, false, 0, 2},
		{"locked pet", true, 3, 3, 3, true, false, 0, 3},
		{"mixed price", false, 2, 2, 3, true, false, 0, 1},
		{"not enough", false, 1, 1, 3, false, true, 1, 1},
	} {
		t.Run(tc.name, func(t *testing.T) {
			repo := newItemServiceTestRepo()
			for _, it := range []*domainitem.Item{
				{ID: 1, CharacterID: 1, TemplateID: 1367, StackCount: tc.locked, SlotType: domainitem.SlotTypeBag, SlotIndex: 0, IsBound: true},
				{ID: 2, CharacterID: 1, TemplateID: 1367, StackCount: tc.free, SlotType: domainitem.SlotTypeBag, SlotIndex: 1},
			} {
				repo.items[it.ID] = it
			}
			service := NewService(repo, zap.NewNop())
			_, lockedSpent, err := service.ConsumeCarriedItemsForPet(context.Background(), 1, 1367, tc.count, tc.petBound)
			if (err != nil) != tc.wantErr || lockedSpent != tc.wantLockedSpent {
				t.Fatalf("locked spent %v want %v, error %v", lockedSpent, tc.wantLockedSpent, err)
			}
			left := map[bool]int{}
			items, _ := repo.FindByCharacterAndSlotType(context.Background(), 1, domainitem.SlotTypeBag)
			for _, it := range items {
				left[it.IsBound] += it.StackCount
			}
			if left[true] != tc.wantLocked || left[false] != tc.wantFree {
				t.Fatalf("left locked %d want %d, free %d want %d", left[true], tc.wantLocked, left[false], tc.wantFree)
			}
		})
	}
}
