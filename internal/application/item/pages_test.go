package item

import (
	"context"
	"encoding/json"
	"errors"
	"testing"

	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

func TestQuestAndPetPagesTakeOnlyTheirOwnThings(t *testing.T) {
	repo := newItemServiceTestRepo()
	service := NewService(repo, zap.NewNop())
	data := gamedata.NewManager(nil, zap.NewNop())
	if err := data.GetCache().LoadTable(models.TableItemTemplate, []json.RawMessage{
		mustItemJSON(t, models.ItemTemplateTemplate{ID: 1, Type: 508}),
		mustItemJSON(t, models.ItemTemplateTemplate{ID: 2, Type: 500}),
	}); err != nil {
		t.Fatal(err)
	}
	if err := data.GetCache().LoadTable(models.TableEquiptTemplate, []json.RawMessage{
		mustItemJSON(t, models.EquiptTemplateTemplate{ID: 1, Kind: 1}),
		mustItemJSON(t, models.EquiptTemplateTemplate{ID: 3, Kind: 9}),
	}); err != nil {
		t.Fatal(err)
	}
	service.SetGameDataManager(data)
	put := func(id int64, template int, kind domainitem.ItemType, place domainitem.SlotType, index int) {
		repo.items[id] = &domainitem.Item{ID: id, CharacterID: 9, TemplateID: template, ItemType: kind, SlotType: place, SlotIndex: index, StackCount: 1}
	}
	put(1, 1, domainitem.ItemTypeMaterial, domainitem.SlotTypeBag, 0)
	put(2, 2, domainitem.ItemTypeMaterial, domainitem.SlotTypeBag, 1)
	put(3, 1, domainitem.ItemTypeEquipment, domainitem.SlotTypeBag, 2)
	put(4, 3, domainitem.ItemTypeEquipment, domainitem.SlotTypeBag, 3)
	ctx := context.Background()
	for name, c := range map[string]struct {
		id   int64
		page domainitem.SlotType
		want error
	}{
		"plain thing on the quest page":         {2, domainitem.SlotTypeQuestBag, ErrQuestPage},
		"gear with the number of a quest thing": {3, domainitem.SlotTypeQuestBag, ErrQuestPage},
		"plain thing on the pet page":           {2, domainitem.SlotTypePetItemBag, ErrPetPage},
		"gear of people on the pet page":        {3, domainitem.SlotTypePetItemBag, ErrPetPage},
		"quest thing on the quest page":         {1, domainitem.SlotTypeQuestBag, nil},
		"gear of pets on the pet page":          {4, domainitem.SlotTypePetItemBag, nil},
	} {
		if err := service.MoveItem(ctx, 9, c.id, c.page, 0); !errors.Is(err, c.want) {
			t.Errorf("%s: %v", name, err)
		}
	}
	if err := service.MoveItem(ctx, 9, 4, domainitem.SlotTypeBag, 1); !errors.Is(err, ErrPetPage) {
		t.Fatalf("a swap must not bring a plain thing to the pet page: %v", err)
	}
	if repo.items[4].SlotType != domainitem.SlotTypePetItemBag || repo.items[2].SlotIndex != 1 {
		t.Fatal("a refused swap must move nothing")
	}
}
