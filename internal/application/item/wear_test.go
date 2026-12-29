// Cheating with slots and counts: wrong slot, level or profession, worn slots reached by dragging,
// and splitting a stack by a negative number, which used to create items.
package item

import (
	"context"
	"encoding/json"
	"errors"
	"testing"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

type oneCharacter struct {
	character.Repository
	char *character.Character
}

func (r oneCharacter) FindByID(context.Context, int64) (*character.Character, error) {
	return r.char, nil
}

func wearService(t *testing.T) (*Service, *itemServiceTestRepo) {
	t.Helper()
	repo := newItemServiceTestRepo()
	service := NewService(repo, zap.NewNop())
	data := gamedata.NewManager(nil, zap.NewNop())
	if err := data.GetCache().LoadTable(models.TableEquiptTemplate, []json.RawMessage{
		mustItemJSON(t, models.EquiptTemplateTemplate{ID: 1, Position: 8, ReqLevel: 1, ReqClass: "|1|2|"}),
		mustItemJSON(t, models.EquiptTemplateTemplate{ID: 2, Position: 1, ReqLevel: 50, ReqClass: "|1|"}),
		mustItemJSON(t, models.EquiptTemplateTemplate{ID: 3, Position: 1, ReqLevel: 1, ReqClass: "|4|"}),
	}); err != nil {
		t.Fatal(err)
	}
	service.SetGameDataManager(data)
	service.SetCharacterRepository(oneCharacter{char: &character.Character{ID: 9, Level: 10, ClassID: 1, BagSlotNum: 1}})
	for id, template := range map[int64]int{11: 1, 12: 1, 13: 2, 14: 3} {
		repo.items[id] = &domainitem.Item{ID: id, CharacterID: 9, TemplateID: template, ItemType: domainitem.ItemTypeEquipment, SlotIndex: int(id), StackCount: 1}
	}
	repo.items[20] = &domainitem.Item{ID: 20, CharacterID: 9, TemplateID: 5, ItemType: domainitem.ItemTypeConsumable, SlotIndex: 20, StackCount: 3}
	return service, repo
}

func TestEquipmentGoesOnlyWhereItBelongs(t *testing.T) {
	service, repo := wearService(t)
	ctx := context.Background()
	for name, c := range map[string]struct {
		id   int64
		slot domainitem.EquipSlot
		want error
	}{
		"another slot":     {11, 2, pkgerrors.ErrInvalidSlot},
		"level too low":    {13, -1, pkgerrors.ErrInsufficientLevel},
		"wrong profession": {14, -1, pkgerrors.ErrCannotEquip},
	} {
		if _, err := service.EquipItem(ctx, 9, c.id, c.slot); !errors.Is(err, c.want) {
			t.Errorf("%s: %v", name, err)
		}
	}
	for _, id := range []int64{11, 12} {
		if _, err := service.EquipItem(ctx, 9, id, -1); err != nil {
			t.Fatal(err)
		}
	}
	if repo.items[11].SlotType != domainitem.SlotTypeBag || repo.items[12].SlotIndex != 7 {
		t.Fatalf("two items worn for one position: %+v %+v", repo.items[11], repo.items[12])
	}
}

func TestWhatIsWornIsBoundAndStaysSo(t *testing.T) {
	service, repo := wearService(t)
	ctx := context.Background()
	if repo.items[11].IsBound || repo.items[14].IsBound {
		t.Fatal("bound before it is worn")
	}
	if _, err := service.EquipItem(ctx, 9, 11, -1); err != nil {
		t.Fatal(err)
	}
	if _, err := service.UnequipItem(ctx, 9, 7); err != nil {
		t.Fatal(err)
	}
	if !repo.items[11].IsBound || repo.items[11].SlotType != domainitem.SlotTypeBag {
		t.Fatalf("taken off: %+v", repo.items[11])
	}
	if _, err := service.EquipItem(ctx, 9, 14, -1); err == nil || repo.items[14].IsBound {
		t.Fatalf("refused gear was bound: %v", err)
	}
}

func TestDraggingCannotReachWornSlotsOrMakeItems(t *testing.T) {
	service, repo := wearService(t)
	ctx := context.Background()
	if err := service.MoveItem(ctx, 9, 13, domainitem.SlotTypeEquipped, 0); !errors.Is(err, pkgerrors.ErrInvalidSlot) {
		t.Fatalf("dragged onto the body: %v", err)
	}
	if err := service.MoveItem(ctx, 9, 13, domainitem.SlotTypeBag, 5000); !errors.Is(err, pkgerrors.ErrInvalidSlot) {
		t.Fatalf("dragged out of the bag: %v", err)
	}
	for _, count := range []int{-5, 0} {
		if _, _, err := service.MoveItemPartial(ctx, 9, 20, domainitem.SlotTypeBag, 3, count); !errors.Is(err, pkgerrors.ErrInvalidInput) {
			t.Fatalf("split by %d: %v", count, err)
		}
		if _, err := service.UseMultiItem(ctx, &character.Character{ID: 9}, 20, count, 0, 0); !errors.Is(err, pkgerrors.ErrInvalidInput) {
			t.Fatalf("used %d: %v", count, err)
		}
	}
	if repo.items[20].StackCount != 3 || len(repo.items) != 5 {
		t.Fatalf("stack %d, items %d", repo.items[20].StackCount, len(repo.items))
	}
}
