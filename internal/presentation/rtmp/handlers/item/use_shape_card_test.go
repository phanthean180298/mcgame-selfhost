package item

import (
	"encoding/json"
	"testing"
	"time"

	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
)

func TestShapeCard_ChangesTheFigureAndIsTaken(t *testing.T) {
	for name, test := range map[string]struct {
		template, left int
		created        time.Time
		before, after  int64
	}{
		"one use":               {template: 1403, left: 1, created: time.Now(), after: 2060100000027},
		"a new one replaces":    {template: 1404, left: 1, created: time.Now(), before: 2060100000027, after: 2060090000071},
		"a month card stays":    {template: 1524, left: 2, created: time.Now(), after: 2060100000027},
		"a month card is over":  {template: 1524, left: 2, created: time.Now().AddDate(0, -2, 0)},
		"restore":               {template: 1402, left: 1, created: time.Now(), before: 2060100000027},
		"restore without shape": {template: 1402, left: 2, created: time.Now()},
	} {
		t.Run(name, func(t *testing.T) {
			char := &domainchar.Character{ID: 1, Name: "tester", Level: 50}
			if test.before > 0 {
				char.SetPMTransform(test.before, time.Now().Add(time.Hour), "")
			}
			card := &domainitem.Item{ID: 78, CharacterID: 1, TemplateID: test.template, ItemType: domainitem.ItemTypeConsumable, SlotType: domainitem.SlotTypeBag, StackCount: 2, CreatedAt: test.created}
			handler, ctx := buildItemTestHandler(t, char, card)
			raw, err := json.Marshal(models.ItemTemplateTemplate{ID: int64(test.template), Type: 550, UseType: 1})
			if err != nil {
				t.Fatal(err)
			}
			if err := handler.gameData.GetCache().LoadTable(models.TableItemTemplate, []json.RawMessage{raw}); err != nil {
				t.Fatal(err)
			}
			if _, handled := handler.useShapeCard(ctx, char, card); !handled {
				t.Fatal("the card was not handled")
			}
			figure, _ := char.ActivePMTransformResCode(time.Now())
			if left, _ := carried(t, handler, ctx, test.template); left != test.left || figure != test.after {
				t.Fatalf("left %d, figure %d", left, figure)
			}
		})
	}
}

func TestCostumeChange_KeepsTheShape(t *testing.T) {
	char := &domainchar.Character{ID: 1}
	if itemDressNeedsResolvedRefresh(char) {
		t.Fatal("a plain figure shows its new costume")
	}
	char.SetPMTransform(2060100000027, time.Now().Add(time.Hour), "")
	if !itemDressNeedsResolvedRefresh(char) {
		t.Fatal("the costume would cover the shape")
	}
}
