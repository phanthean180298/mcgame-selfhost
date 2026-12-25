// A herb patch grows on a map its skill text names, gives its amount and then moves.
package npc

import (
	"encoding/json"
	"slices"
	"testing"

	"go.uber.org/zap"

	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"
)

func TestHerbPatchGrowsGivesAndMoves(t *testing.T) {
	manager := gamedata.NewManager(nil, zap.NewNop())
	row := func(id, kind, mapID, x, num int) json.RawMessage {
		return mustRawJSON(t, map[string]interface{}{"id": id, "type": kind, "pos_map_id": mapID, "pos_x": x, "pos_y": 500, "num": num, "lv": 1})
	}
	if err := manager.GetCache().LoadTable(models.TableNpc, []json.RawMessage{
		row(1241, 23, 200, 2100, 50), row(1248, 23, 200, 2100, 50),
		row(1, 10, 2, 100, 1), row(2, 21, 15, 900, 1), row(3, 2, 2, 400, 1),
	}); err != nil {
		t.Fatal(err)
	}
	var shown, hidden int
	patches := newHerbPatches(manager, func(_ *models.NpcTemplate, on bool) {
		if on {
			shown++
		} else {
			hidden++
		}
	})
	patches.placeMissing()
	patches.placeMissing()

	first := manager.GetNPC(1241)
	allowed := []herbSpot{{2, 170, 500}, {15, 970, 500}}
	if !slices.Contains(allowed, spotOf(first)) || shown != 1 {
		t.Fatalf("placed at %+v, shown %d", spotOf(first), shown)
	}
	if int(manager.GetNPC(1248).PosMapID) != herbUnplacedMap {
		t.Fatal("a herb without a named map was placed")
	}
	amount := patches.remaining(1241)
	if amount < 45 || amount > 55 {
		t.Fatalf("amount %d", amount)
	}
	for i := range amount {
		if !patches.take(first) {
			t.Fatalf("pick %d of %d refused", i+1, amount)
		}
	}
	if patches.take(first) {
		t.Fatal("picked from the place the patch has left")
	}
	if second := manager.GetNPC(1241); spotOf(second) == spotOf(first) || !slices.Contains(allowed, spotOf(second)) {
		t.Fatalf("moved from %+v to %+v", spotOf(first), spotOf(second))
	}
	if shown != 2 || hidden != 1 {
		t.Fatalf("shown %d, hidden %d", shown, hidden)
	}
}
