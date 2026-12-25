// The fishing and herb books teach their skill; the hidden weapon book has nothing to teach and stays.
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

func TestUseLifeSkillBook(t *testing.T) {
	cases := map[string]struct {
		bookID, skillID int
	}{
		"fishing":       {appskill.FishSkillBookTemplateID, 4931},
		"herbs":         {appskill.HerbSkillBookTemplateID, 4975},
		"hidden weapon": {appskill.HiddenWeaponBookTemplateID, 0},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			char := &domainchar.Character{ID: 1, Level: 60}
			book := &domainitem.Item{ID: 78, CharacterID: 1, TemplateID: tc.bookID, ItemType: domainitem.ItemTypeConsumable, SlotType: domainitem.SlotTypeBag, StackCount: 1}
			handler, ctx := buildItemTestHandler(t, char, book)
			cache := handler.gameData.GetCache()
			if err := cache.LoadTable(models.TableItemTemplate, []json.RawMessage{
				itemSkillRawJSON(t, map[string]interface{}{"id": tc.bookID, "type": 505, "req_level": 50}),
			}); err != nil {
				t.Fatal(err)
			}
			if err := cache.LoadTable(models.TableSkill, []json.RawMessage{
				itemSkillRawJSON(t, map[string]interface{}{"id": 4931, "type": appskill.FishSkillType, "level": 1, "req_level": 50}),
				itemSkillRawJSON(t, map[string]interface{}{"id": 4975, "type": appskill.HerbSkillType, "level": 1, "req_level": 50}),
			}); err != nil {
				t.Fatal(err)
			}
			repo := newItemSkillTestRepo()
			service := appskill.NewService(repo, zaptest.NewLogger(t))
			service.SetCharacterRepository(&itemTestCharacterRepo{char: char})
			service.SetGameDataManager(handler.gameData)
			handler.SetSkillService(service)

			if _, err := handler.UseItem(ctx, []interface{}{float64(1), float64(-1), float64(book.ID)}); err != nil {
				t.Fatal(err)
			}

			_, err := handler.itemService.GetItemByID(ctx.Context, 1, book.ID)
			if spent := err != nil; spent != (tc.skillID > 0) {
				t.Fatalf("book spent = %v", spent)
			}
			if tc.skillID > 0 {
				if known, _ := repo.HasSkill(ctx.Context, 1, tc.skillID); !known {
					t.Fatalf("skill %d not learned", tc.skillID)
				}
			}
		})
	}
}
