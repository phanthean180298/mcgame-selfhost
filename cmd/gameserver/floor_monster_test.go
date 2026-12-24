// Open-sourced by BaoLT

package main

import (
	"testing"

	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/domain/petarena"
	"mcgame-server/internal/gamedata/models"
)

func TestFloorMonsterIsAFairMatchForPets(t *testing.T) {
	wild := &models.CreatureTemplate{ID: 1, Name: "wild", GrowBase: 0.8, Life: 3500,
		AttStrength: 2, AttAgility: 1, AttStamina: 2, AttIntelligence: 2, AttEnergy: 3,
		AptStrength: 1850, AptAgility: 1800, AptStamina: 1750, AptIntelligence: 1800, AptEnergy: 1800}
	simulator := petarena.NewBattleSimulator()
	for _, level := range []int{31, 90, 180} {
		monster := raisedPet(wild, level)
		strong, weak := raisedPet(wild, level+60), raisedPet(wild, level/3)
		t.Logf("level %d: hp %d, stats %v", level, monster.MaxHP, monster.GetCombatStats())
		if got := simulator.SimulateTeams([]*domainpet.Pet{strong, strong, strong}, []*domainpet.Pet{monster}, 24); got != petarena.TeamWon {
			t.Errorf("level %d: a much stronger team must win, got %v", level, got)
		}
		if got := simulator.SimulateTeams([]*domainpet.Pet{weak}, []*domainpet.Pet{monster}, 24); got == petarena.TeamWon {
			t.Errorf("level %d: a much weaker pet must not win", level)
		}
	}
}
