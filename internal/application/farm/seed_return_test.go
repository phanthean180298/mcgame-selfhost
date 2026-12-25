// A money tree that cannot be saved gives its seed back.
package farm

import (
	"context"
	"errors"
	"testing"

	appitem "mcgame-server/internal/application/item"
	"mcgame-server/internal/domain/farm"
	domainitem "mcgame-server/internal/domain/item"

	"go.uber.org/zap"
)

var errNotSaved = errors.New("not saved")

type unsavedPlots struct{ stubRepository }

func (*unsavedPlots) Upsert(context.Context, *farm.Plot) error { return errNotSaved }

func TestSeedComesBackWhenPlantingFails(t *testing.T) {
	for _, stack := range []int{1, 3} {
		items := &stubItemRepository{nextID: 5, items: map[int64]*domainitem.Item{5: {
			ID: 5, CharacterID: 1, TemplateID: 2909, ItemType: domainitem.ItemTypeConsumable, SlotType: domainitem.SlotTypeBag, StackCount: stack,
		}}}
		service := NewService(&unsavedPlots{}, nil, appitem.NewService(items, zap.NewNop()), zap.NewNop())

		if _, err := service.PlantMoneyTree(context.Background(), 1, 1707); !errors.Is(err, errNotSaved) {
			t.Fatalf("got %v", err)
		}
		left := 0
		for _, it := range items.items {
			if it.TemplateID == 2909 {
				left += it.StackCount
			}
		}
		if left != stack {
			t.Errorf("%d seeds left of %d", left, stack)
		}
	}
}
