package gamedata

import (
	"encoding/json"
	"testing"

	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

func TestRetiredItems_AreNeitherSoldNorGiven(t *testing.T) {
	c := NewCache(zap.NewNop())
	rows := make([]json.RawMessage, 0, 4)
	for id, item := range map[int]int{1: 4015, 2: 1036, 3: 5119, 4: 5120} {
		row, err := json.Marshal(map[string]any{"id": id, "sid": 65, "qid": 7, "item_id": item, "itemId": item, "type": 29})
		if err != nil {
			t.Fatal(err)
		}
		rows = append(rows, row)
	}
	for _, table := range []string{models.TableShopSlot, models.TableQuestAward} {
		if err := c.LoadTable(table, rows); err != nil {
			t.Fatal(err)
		}
	}
	if len(c.GetAllShopSlots()) != 1 || c.GetShopSlot(1) != nil || len(c.GetQuestAwards(7)) != 1 {
		t.Fatalf("slots %d, awards %d", len(c.GetAllShopSlots()), len(c.GetQuestAwards(7)))
	}
}
