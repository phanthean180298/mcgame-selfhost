// A row of the plan goes before the field `at`, and a person with a random place stands there.
package models

import (
	"testing"
	"time"

	"mcgame-server/internal/domain/npcplan"
)

func TestIsActiveAt_ThePlanGoesFirst(t *testing.T) {
	night := time.Date(2026, 12, 27, 3, 0, 0, 0, GameTimezone)
	for id, want := range map[int64]bool{61: false, 62: false, 41: false, 46: true, 2071: false, 60: true} {
		npc := &NpcTemplate{ID: id, At: "0-23|0-6|1-31|0-11|FestalSearching"}
		if npc.IsActiveAt(night) != want {
			t.Errorf("npc %d: want %v", id, want)
		}
	}
}

func TestIsActiveAt_DateRangeWithAnotherField(t *testing.T) {
	npc := &NpcTemplate{ID: 1859, At: "new|2025/6/1/12/0/0-2025/6/3/23/59/0|12-20"}
	if npc.IsActiveAt(time.Date(2026, 12, 27, 3, 0, 0, 0, GameTimezone)) || !npc.IsActiveAt(time.Date(2025, 6, 2, 13, 0, 0, 0, GameTimezone)) {
		t.Fatal("the lost child does not follow its dates")
	}
}

func TestSpot_MovesWithThePlan(t *testing.T) {
	npc := &NpcTemplate{ID: 990041, PosX: 5, PosY: 6}
	if x, y := npc.Spot(); x != 5 || y != 6 {
		t.Fatalf("%d,%d", x, y)
	}
	npcplan.Move(990041, 70, 80)
	if x, y := npc.Spot(); x != 70 || y != 80 {
		t.Fatalf("%d,%d", x, y)
	}
}
