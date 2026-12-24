// Open-sourced by BaoLT

// The fight for the next floor of the carve space. The five places of the saved team fight on their own
// against the team of the floor for at most 24 rounds, as the client's texts say. Only a win uses up a try.
package pet

import (
	"context"
	"errors"
	"fmt"

	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/domain/petarena"
)

const (
	ppveRounds      = 24
	ppveTeamPlaces  = 5
	ppveLevelAhead  = 5
	ppveFloorLevel  = 30
	ppveEnemyFloors = 30
)

var ErrPPVENoTeam = errors.New("ppve: no pet set for the challenge")

type PPVEPets interface {
	FindByID(ctx context.Context, id int64) (*domainpet.Pet, error)
}

type PPVEMonster func(level, place int) *domainpet.Pet

func (s *PPVEService) SetFights(pets PPVEPets, monster PPVEMonster) {
	s.pets, s.monster = pets, monster
}

func FloorEnemies(floor int) (level, count int) {
	return ppveFloorLevel + floor, min(1+(floor-1)/ppveEnemyFloors, ppveTeamPlaces)
}

func (s *PPVEService) FightNextFloor(ctx context.Context, charID int64) (petarena.TeamResult, error) {
	if s == nil || s.pets == nil || s.monster == nil || s.chars == nil {
		return petarena.TeamNotOver, errors.New("ppve: fights not configured")
	}
	state, err := s.LoadState(ctx, charID)
	if err != nil {
		return petarena.TeamNotOver, err
	}
	if state.PPVEFloor >= PPVEMaxFloor {
		return petarena.TeamNotOver, ErrAlreadyMaxFloor
	}
	team, err := s.challengeTeam(ctx, charID, state)
	if err != nil {
		return petarena.TeamNotOver, err
	}
	level, count := FloorEnemies(state.PPVEFloor + 1)
	enemies := make([]*domainpet.Pet, 0, count)
	for place := 0; place < count; place++ {
		enemy := s.monster(level, place)
		if enemy == nil {
			return petarena.TeamNotOver, fmt.Errorf("ppve: no monster for place %d", place)
		}
		enemies = append(enemies, enemy)
	}
	return petarena.NewBattleSimulator().SimulateTeams(team, enemies, ppveRounds), nil
}

func (s *PPVEService) challengeTeam(ctx context.Context, charID int64, state *PPVEState) ([]*domainpet.Pet, error) {
	owner, err := s.chars.FindByID(ctx, charID)
	if err != nil {
		return nil, fmt.Errorf("ppve: read owner: %w", err)
	}
	team := []*domainpet.Pet{}
	kinds := map[int]bool{}
	for place := 1; place <= ppveTeamPlaces; place++ {
		entry, _ := state.PPVEConfig[fmt.Sprintf("%d", place)].(map[string]interface{})
		petID, ok := toInt(entry["pid"])
		if !ok || petID <= 0 {
			continue
		}
		member, err := s.pets.FindByID(ctx, int64(petID))
		if err != nil || member == nil || member.CharacterID != charID {
			continue
		}
		if !member.IsBound() || member.Level > owner.Level+ppveLevelAhead || kinds[member.TemplateID] {
			continue
		}
		kinds[member.TemplateID] = true
		boosted, err := s.BoostFighter(ctx, charID, member)
		if err != nil {
			return nil, err
		}
		team = append(team, boosted)
	}
	if len(team) == 0 {
		return nil, ErrPPVENoTeam
	}
	return team, nil
}
