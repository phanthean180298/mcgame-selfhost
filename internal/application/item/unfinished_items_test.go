// Items without an effect stay in the bag, amounts below one are refused, and medicines heal what
// their original text says.
package item

import (
	"context"
	"encoding/json"
	"testing"

	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

func unfinishedItemsService(t *testing.T, templates ...models.ItemTemplateTemplate) (*Service, *itemServiceTestRepo) {
	t.Helper()
	rows := make([]json.RawMessage, 0, len(templates))
	for _, tpl := range templates {
		raw, err := json.Marshal(tpl)
		if err != nil {
			t.Fatal(err)
		}
		rows = append(rows, raw)
	}
	data := gamedata.NewManager(nil, zap.NewNop())
	if err := data.GetCache().LoadTable(models.TableItemTemplate, rows); err != nil {
		t.Fatal(err)
	}
	repo := newItemServiceTestRepo()
	service := NewService(repo, zap.NewNop())
	service.SetGameDataManager(data)
	return service, repo
}

func bagStack(t *testing.T, repo *itemServiceTestRepo, templateID, count int) *domainitem.Item {
	t.Helper()
	it := &domainitem.Item{CharacterID: 1, TemplateID: templateID, ItemType: domainitem.ItemTypeConsumable, StackCount: count, SlotType: domainitem.SlotTypeBag}
	if err := repo.Create(context.Background(), it); err != nil {
		t.Fatal(err)
	}
	return it
}

func stackLeft(repo *itemServiceTestRepo, id int64) int {
	if it, ok := repo.items[id]; ok {
		return it.StackCount
	}
	return 0
}

func TestItemsWithoutEffectStayInTheBag(t *testing.T) {
	cases := map[string]models.ItemTemplateTemplate{
		"scroll":           {ID: 9001, Type: 500, UseType: 1},
		"brewed medicine":  {ID: 2425, Type: 501, UseType: 3, I1: 2400, I2: 2401},
		"food":             {ID: 9003, Type: 502, UseType: 3, I1: 2400, I2: 2401},
		"skill book":       {ID: 9002, Type: 505, UseType: 1},
		"on another item":  {ID: 9004, Type: 520, UseType: 1},
		"pet item":         {ID: 9005, Type: 999, UseType: 2},
		"no known handler": {ID: 9006, Type: 999, UseType: 1},
	}
	for name, tpl := range cases {
		t.Run(name, func(t *testing.T) {
			service, repo := unfinishedItemsService(t, tpl)
			it := bagStack(t, repo, int(tpl.ID), 3)
			char := &domainchar.Character{ID: 1, Level: 100, CurrentHP: 1, MaxHP: 1000}

			_, _, err := service.UseItem(context.Background(), char, it.ID, &UseContext{TargetID: 7})
			if !pkgerrors.Is(err, pkgerrors.ErrCannotUseItem) {
				t.Fatalf("UseItem() error = %v", err)
			}
			_, err = service.UseMultiItem(context.Background(), char, it.ID, 2, 1, 0)
			if !pkgerrors.Is(err, pkgerrors.ErrCannotUseItem) {
				t.Fatalf("UseMultiItem() error = %v", err)
			}
			if left := stackLeft(repo, it.ID); left != 3 || char.CurrentHP != 1 {
				t.Fatalf("stack = %d, hp = %d", left, char.CurrentHP)
			}
		})
	}
}

func TestSkillBookIsUsedUpOnlyAfterItTaught(t *testing.T) {
	service, repo := unfinishedItemsService(t, models.ItemTemplateTemplate{ID: 2409, Type: 505, UseType: 1})
	it := bagStack(t, repo, 2409, 2)
	char := &domainchar.Character{ID: 1, Level: 100}
	if _, _, err := service.UseItem(context.Background(), char, it.ID, &UseContext{BookLearned: true}); err != nil {
		t.Fatal(err)
	}
	if left := stackLeft(repo, it.ID); left != 1 {
		t.Fatalf("stack = %d, want 1", left)
	}
}

func TestUseItemOnTargetKeepsTheItem(t *testing.T) {
	service, repo := unfinishedItemsService(t)
	it := bagStack(t, repo, 9004, 1)
	if _, err := service.UseItemOnTarget(context.Background(), 1, it.ID); !pkgerrors.Is(err, pkgerrors.ErrCannotUseItem) {
		t.Fatalf("error = %v", err)
	}
	if stackLeft(repo, it.ID) != 1 {
		t.Fatal("the item was taken")
	}
}

func TestConsumeItemsByTemplateIDRefusesAmountsBelowOne(t *testing.T) {
	service, repo := unfinishedItemsService(t)
	it := bagStack(t, repo, 16, 1)
	for _, count := range []int{0, -1, -1000} {
		if ok, err := service.ConsumeItemsByTemplateID(context.Background(), 1, 16, count); ok || err == nil {
			t.Fatalf("count %d: ok = %v, err = %v", count, ok, err)
		}
	}
	if left := stackLeft(repo, it.ID); left != 1 {
		t.Fatalf("stack = %d, want 1", left)
	}
}

func TestHealAmounts(t *testing.T) {
	cases := []struct{ id, level, hp, mp int }{
		{1, 0, 300, 0}, {158, 90, 0, 300}, {2425, 60, 4500, 0}, {2426, 60, 0, 2400},
		{2428, 60, 6000, 0}, {2429, 60, 0, 3600}, {2681, 60, 0, 4500}, {2432, 60, 0, 0}, {2425, -5, 0, 0},
	}
	for _, c := range cases {
		if hp, mp := HealAmounts(c.id, c.level); hp != c.hp || mp != c.mp {
			t.Errorf("item %d level %d = %d, %d; want %d, %d", c.id, c.level, hp, mp, c.hp, c.mp)
		}
	}
}
