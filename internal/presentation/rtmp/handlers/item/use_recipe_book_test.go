// A recipe book is spent only when its recipe is learned.
package item

import (
	"encoding/json"
	"testing"

	appskill "mcgame-server/internal/application/skill"
	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainskill "mcgame-server/internal/domain/skill"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap/zaptest"
)

func TestUseRecipeBook(t *testing.T) {
	cases := map[string]struct {
		bookID, cookLevel, recipeID, wantLeft int
	}{
		"same name":          {2600, 7, 5201, 1},
		"renamed book":       {2641, 7, 5207, 1},
		"cook level too low": {2641, 6, 0, 2},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			char := &domainchar.Character{ID: 1, Level: 60}
			book := &domainitem.Item{ID: 77, CharacterID: 1, TemplateID: tc.bookID, ItemType: domainitem.ItemTypeConsumable, SlotType: domainitem.SlotTypeBag, StackCount: 2}
			handler, ctx := buildItemTestHandler(t, char, book)
			loadRecipeBookData(t, handler)
			repo := newItemSkillTestRepo()
			if err := repo.Create(ctx.Context, &domainskill.CharacterSkill{CharacterID: 1, SkillID: 100, Level: tc.cookLevel}); err != nil {
				t.Fatal(err)
			}
			service := appskill.NewService(repo, zaptest.NewLogger(t))
			service.SetCharacterRepository(&itemTestCharacterRepo{char: char})
			service.SetGameDataManager(handler.gameData)
			handler.SetSkillService(service)

			for range 2 {
				if _, err := handler.UseItem(ctx, []interface{}{float64(1), float64(-1), float64(book.ID)}); err != nil {
					t.Fatal(err)
				}
			}

			left, err := handler.itemService.GetItemByID(ctx.Context, 1, book.ID)
			if err != nil || left.StackCount != tc.wantLeft {
				t.Fatalf("books left = %+v, %v; want %d", left, err, tc.wantLeft)
			}
			for _, id := range []int{5201, 5207} {
				if known, _ := repo.HasSkill(ctx.Context, 1, id); known != (id == tc.recipeID) {
					t.Fatalf("recipe %d known = %v", id, known)
				}
			}
		})
	}
}

func loadRecipeBookData(t *testing.T, handler *Handler) {
	t.Helper()
	cache := handler.gameData.GetCache()
	if err := cache.LoadTable(models.TableItemTemplate, []json.RawMessage{
		itemSkillRawJSON(t, map[string]interface{}{"id": 2600, "name": "Canh", "type": 516}),
		itemSkillRawJSON(t, map[string]interface{}{"id": 2641, "name": "Sách Dạy Nấu Cá Xào Thạch Trúc", "type": 516}),
	}); err != nil {
		t.Fatal(err)
	}
	if err := cache.LoadTable(models.TableSkill, []json.RawMessage{
		itemSkillRawJSON(t, map[string]interface{}{"id": 100, "name": "Nấu Ăn", "type": appskill.CookSkillType, "level": 7}),
		itemSkillRawJSON(t, map[string]interface{}{"id": 5201, "name": "Canh", "type": appskill.CookbookSkillType, "level": 1}),
		itemSkillRawJSON(t, map[string]interface{}{"id": 5207, "name": "Sách Dạy Nấu Cá Xào Mướp", "type": appskill.CookbookSkillType, "level": 7}),
	}); err != nil {
		t.Fatal(err)
	}
}
