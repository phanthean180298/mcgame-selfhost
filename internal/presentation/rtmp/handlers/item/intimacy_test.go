package item

import (
	"context"
	"errors"
	"testing"

	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
)

type fakeIntimacy struct {
	total int
	err   error
}

func (f *fakeIntimacy) AddIntimacy(_ context.Context, _, _ int64, amount int) (int, bool, error) {
	if f.err != nil {
		return 0, false, f.err
	}
	f.total += amount
	return f.total, true, nil
}

func TestGiveIntimacy_TakesTheGiftsOnlyWhenTheyCount(t *testing.T) {
	giver, receiver := &domainchar.Character{ID: 1, Name: "giver"}, &domainchar.Character{ID: 2, Name: "receiver"}
	for name, test := range map[string]struct {
		count, left, total int
		err                error
	}{
		"counted":           {count: 2, left: 3, total: 1320},
		"more than carried": {count: 6, left: 5},
		"not counted":       {count: 2, left: 5, err: errors.New("database away")},
	} {
		t.Run(name, func(t *testing.T) {
			roses := &domainitem.Item{ID: 78, CharacterID: 1, TemplateID: 32, ItemType: domainitem.ItemTypeConsumable, SlotType: domainitem.SlotTypeBag, StackCount: 5}
			handler, ctx := buildItemTestHandler(t, giver, roses)
			store := &fakeIntimacy{err: test.err}
			handler.SetIntimacyStore(store)
			_ = handler.giveIntimacy(ctx, giver, receiver, 32, test.count, intimacyGifts[32].amount*test.count)
			if left, _ := carried(t, handler, ctx, 32); left != test.left || store.total != test.total {
				t.Fatalf("left %d, total %d", left, store.total)
			}
		})
	}
}
