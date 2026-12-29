// Open-sourced by BaoLT

package main

import (
	"testing"

	appcombat "mcgame-server/internal/application/combat"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/domain/petarena"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

func TestFloorMonsterIsAFairMatchForPets(t *testing.T) {
	wild := &models.CreatureTemplate{ID: 1, Name: "wild", GrowBase: 0.8, Life: 3500,
		AttStrength: 2, AttAgility: 1, AttStamina: 2, AttIntelligence: 2, AttEnergy: 3,
		AptStrength: 1850, AptAgility: 1800, AptStamina: 1750, AptIntelligence: 1800, AptEnergy: 1800}
	stage := appcombat.NewService(nil, nil, nil, nil, nil, nil, zap.NewNop())
	fight := func(home, away []*domainpet.Pet) petarena.TeamResult {
		match, err := stage.PlayPets(standing(home), standing(away))
		if err != nil {
			t.Fatal(err)
		}
		return match.Result
	}
	for _, level := range []int{31, 90, 180} {
		monster := raisedPet(wild, level)
		strong, weak := raisedPet(wild, level+60), raisedPet(wild, level/3)
		t.Logf("level %d: hp %d, stats %v", level, monster.MaxHP, monster.GetCombatStats())
		if got := fight([]*domainpet.Pet{strong, strong, strong}, []*domainpet.Pet{monster}); got != petarena.TeamWon {
			t.Errorf("level %d: a much stronger team must win, got %v", level, got)
		}
		if got := fight([]*domainpet.Pet{weak}, []*domainpet.Pet{monster}); got == petarena.TeamWon {
			t.Errorf("level %d: a much weaker pet must not win", level)
		}
	}
}

func standing(pets []*domainpet.Pet) []petarena.Member {
	team := make([]petarena.Member, 0, len(pets))
	for index, pet := range pets {
		team = append(team, petarena.Member{Pet: pet, Place: 5 + index})
	}
	return team
}
