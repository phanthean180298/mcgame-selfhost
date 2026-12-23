// Open-sourced by BaoLT

// Tower floors keep their team and level in range, and training shares follow the room and the tier.
package activity

import (
	"math"
	"testing"

	"mcgame-server/internal/application/tower"
)

func TestTowerFloors(t *testing.T) {
	for number := 1; number <= tower.Floors; number++ {
		floor := towerFloor(number)
		if len(floor.Boss) != 1 || len(floor.Creatures) != 2 || floor.Level < tower.MinLevel {
			t.Fatalf("floor %d: %+v", number, floor)
		}
	}
	if level := towerFloor(tower.Floors).Level; level != 193 {
		t.Fatalf("last floor level = %d", level)
	}
}

func TestTowerShare(t *testing.T) {
	always := func() float64 { return 0 }
	never := func() float64 { return 1 }
	exp, essence := towerShare(tower.Award{Shares: 10}, always)
	if math.Abs(exp-0.2) > 1e-9 || essence != 10 {
		t.Fatalf("public: %v %d", exp, essence)
	}
	exp, essence = towerShare(tower.Award{Shares: 10, Tier: 2, Advanced: true}, always)
	if math.Abs(exp-1.2) > 1e-9 || essence != 30 {
		t.Fatalf("advanced: %v %d", exp, essence)
	}
	if _, essence = towerShare(tower.Award{Shares: 10}, never); essence != 0 {
		t.Fatalf("no luck: %d", essence)
	}
}
