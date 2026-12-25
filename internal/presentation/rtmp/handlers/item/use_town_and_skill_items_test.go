// Skill books are spent only when they teach, and a return charm stays when it cannot carry its owner.
package item

import (
	"encoding/json"
	"testing"

	appskill "mcgame-server/internal/application/skill"
	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap/zaptest"
)

func loadRows(t *testing.T, handler *Handler, table string, rows ...interface{}) {
	t.Helper()
	raws := make([]json.RawMessage, 0, len(rows))
	for _, row := range rows {
		raw, err := json.Marshal(row)
		if err != nil {
			t.Fatal(err)
		}
		raws = append(raws, raw)
	}
	if err := handler.gameData.GetCache().LoadTable(table, raws); err != nil {
		t.Fatal(err)
	}
}

func TestSkillBookIsSpentOnlyWhenItTeaches(t *testing.T) {
	char := &domainchar.Character{ID: 1, ClassID: 1, Level: 10}
	book := &domainitem.Item{ID: 46001, CharacterID: 1, TemplateID: 46, ItemType: domainitem.ItemTypeConsumable, SlotType: domainitem.SlotTypeBag, StackCount: 3}
	handler, ctx := buildItemTestHandler(t, char, book)
	loadRows(t, handler, models.TableItemTemplate, models.ItemTemplateTemplate{ID: 46, Type: 505, UseType: 1})
	loadRows(t, handler, models.TableSkill, map[string]interface{}{
		"id": 1086, "name": "Skill", "type": 1, "kind": 1, "level": 1, "req_level": 1, "req_class": "|1|", "code_name": "one",
	})
	skills := appskill.NewService(newItemSkillTestRepo(), zaptest.NewLogger(t))
	skills.SetCharacterRepository(&itemTestCharacterRepo{char: char})
	skills.SetGameDataManager(handler.gameData)
	handler.SetSkillService(skills)

	for use := 1; use <= 2; use++ {
		if _, err := handler.UseItem(ctx, []interface{}{float64(1), float64(-1), float64(book.ID)}); err != nil {
			t.Fatal(err)
		}
		left, err := handler.itemService.GetItemByID(ctx.Context, 1, book.ID)
		if err != nil || left.StackCount != 2 {
			t.Fatalf("use %d: book = %+v, error = %v; want 2 left", use, left, err)
		}
	}
}

func TestReturnCharmStaysWhenItCannotCarry(t *testing.T) {
	char := &domainchar.Character{ID: 1, Level: 10}
	charm := &domainitem.Item{ID: 3001, CharacterID: 1, TemplateID: 3, ItemType: domainitem.ItemTypeConsumable, SlotType: domainitem.SlotTypeBag, StackCount: 1}
	handler, ctx := buildItemTestHandler(t, char, charm)
	loadRows(t, handler, models.TableItemTemplate, models.ItemTemplateTemplate{ID: 3, Type: 500, UseType: 1})
	if _, err := handler.UseItem(ctx, []interface{}{float64(1), float64(-1), float64(charm.ID)}); err != nil {
		t.Fatal(err)
	}
	if left, err := handler.itemService.GetItemByID(ctx.Context, 1, charm.ID); err != nil || left.StackCount != 1 {
		t.Fatalf("charm = %+v, error = %v", left, err)
	}
}
