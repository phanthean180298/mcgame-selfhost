// Chosen places go before the random ones, and without either the person stands where the data says.
package activity

import (
	"testing"

	"mcgame-server/internal/domain/npcplan"
	"mcgame-server/internal/gamedata/models"
)

func TestPlaceNPC_ChosenThenRandomThenData(t *testing.T) {
	const id = 990062
	t.Cleanup(npcplan.Reset)
	npc := &models.NpcTemplate{ID: id, PosMapID: 23, PosX: 5, PosY: 6}
	random := func(int) [][2]int { return [][2]int{{70, 80}} }
	for name, tc := range map[string]struct {
		plan npcplan.Plan
		x, y int
	}{
		"chosen": {npcplan.Plan{Mode: npcplan.Always, Random: true, Spots: [][2]int{{11, 12}}}, 11, 12},
		"random": {npcplan.Plan{Mode: npcplan.Always, Random: true}, 70, 80},
		"data":   {npcplan.Plan{Mode: npcplan.Always}, 5, 6},
	} {
		npcplan.Move(id, 1, 1)
		npcplan.Set(map[int]npcplan.Plan{id: tc.plan})
		placeNPC(npc, random)
		if x, y := npc.Spot(); x != tc.x || y != tc.y {
			t.Errorf("%s: %d,%d", name, x, y)
		}
	}
	a := npcplan.Plan{Spots: [][2]int{{1, 2}}}
	if !samePlaces(a, npcplan.Plan{Spots: [][2]int{{1, 2}}}) || samePlaces(a, npcplan.Plan{Spots: [][2]int{{1, 3}}}) || samePlaces(a, npcplan.Plan{}) {
		t.Fatal("a new place is not seen")
	}
}
