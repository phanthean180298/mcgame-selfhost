// Cooking spends its ingredients only together with giving the dish and its by-product.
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

func TestNewCook(t *testing.T) {
	cases := map[string]struct {
		known    bool
		freeSlot int
		fish     int
		want     map[int]int
		mastery  int
	}{
		"dish and by-product": {known: true, freeSlot: 2, fish: 5, want: map[int]int{1: 3, 2: 4, 3: 4, 20: 1, 21: 1}, mastery: lifeSkillCraftMasteryGain},
		"room for one only":   {known: true, freeSlot: 1, fish: 5, want: map[int]int{1: 5, 2: 5, 3: 5}},
		"too few ingredients": {known: true, freeSlot: 2, fish: 1, want: map[int]int{1: 1, 2: 5, 3: 5}},
		"recipe not learned":  {freeSlot: 2, fish: 5, want: map[int]int{1: 5, 2: 5, 3: 5}},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			char := &domainchar.Character{ID: 1, Level: 60}
			items := []*domainitem.Item{bagStack(11, 1, 0, tc.fish, 0), bagStack(12, 2, 1, 5, 0), bagStack(13, 3, 2, 5, 0)}
			for slot := 3; slot < domainitem.DefaultBagSlots-tc.freeSlot; slot++ {
				items = append(items, bagStack(int64(100+slot), 1000, slot, 1, 0))
			}
			handler, ctx := buildItemTestHandler(t, char, items...)
			loadTestTables(t, handler, []models.ItemTemplateTemplate{
				{ID: 1, Kind: 6, StackMax: 99}, {ID: 2, Kind: 6, StackMax: 99}, {ID: 3, Kind: 6, StackMax: 99}, {ID: 1000, StackMax: 1},
				{ID: 20, Kind: 5, StackMax: 99, I1: 1, N1: 2, I2: 2, N2: 1, I3: 3, N3: 1}, {ID: 21, Kind: 5, StackMax: 99},
			}, nil)
			if err := handler.gameData.GetCache().LoadTable(models.TableSkill, []json.RawMessage{
				itemSkillRawJSON(t, map[string]interface{}{"id": 100, "type": appskill.CookSkillType, "level": 1}),
				itemSkillRawJSON(t, map[string]interface{}{"id": 200, "type": appskill.CookbookSkillType, "level": 1, "use_item_id": 20, "use_item_type": 21}),
			}); err != nil {
				t.Fatal(err)
			}
			repo := newItemSkillTestRepo()
			learned := []int{100}
			if tc.known {
				learned = append(learned, 200)
			}
			for _, id := range learned {
				if err := repo.Create(ctx.Context, &domainskill.CharacterSkill{CharacterID: 1, SkillID: id, Level: 1}); err != nil {
					t.Fatal(err)
				}
			}
			service := appskill.NewService(repo, zaptest.NewLogger(t))
			service.SetCharacterRepository(&itemTestCharacterRepo{char: char})
			service.SetGameDataManager(handler.gameData)
			handler.SetSkillService(service)

			ingredients := map[string]interface{}{"1": float64(11), "2": float64(12), "3": float64(13)}
			if _, err := handler.NewCook(ctx, []interface{}{ingredients, float64(200), float64(17)}); err != nil {
				t.Fatal(err)
			}

			got := bagTotals(t, handler, ctx)
			for _, id := range []int{1, 2, 3, 20, 21} {
				if got[id] != tc.want[id] {
					t.Fatalf("item %d = %d, want %d", id, got[id], tc.want[id])
				}
			}
			if char.CookDex != tc.mastery {
				t.Fatalf("mastery = %d, want %d", char.CookDex, tc.mastery)
			}
		})
	}
}
