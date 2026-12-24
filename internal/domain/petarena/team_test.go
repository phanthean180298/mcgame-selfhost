// Open-sourced by BaoLT

package petarena

import (
	"testing"

	"mcgame-server/internal/domain/pet"
)

func member(hp int, attack float64) *pet.Pet {
	return &pet.Pet{MaxHP: hp, Property: map[string]interface{}{
		"finalAttack": attack, "finalMAttack": attack, "finalHit": 1000.0, "finalSpeed": 100.0,
	}}
}

func TestSimulateTeams(t *testing.T) {
	strong, weak, wall := member(10000, 5000), member(100, 1), member(10_000_000, 1)
	simulator := NewBattleSimulator()
	if got := simulator.SimulateTeams([]*pet.Pet{strong}, []*pet.Pet{weak, weak}, 24); got != TeamWon {
		t.Fatalf("strong team: %v", got)
	}
	if got := simulator.SimulateTeams([]*pet.Pet{weak}, []*pet.Pet{strong}, 24); got != TeamLost {
		t.Fatalf("weak team: %v", got)
	}
	if got := simulator.SimulateTeams([]*pet.Pet{wall}, []*pet.Pet{wall}, 24); got != TeamNotOver {
		t.Fatalf("two walls: %v", got)
	}
}
