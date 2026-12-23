// Open-sourced by BaoLT

// A single unranked fight between the first pets of two defence teams, used by the training rooms.
package petarena

import (
	"context"
	"errors"
	"fmt"

	"mcgame-server/internal/domain/pet"
)

const (
	duelConfig = "farm"
	duelTeam   = "conf1"
)

var ErrNoDuelPet = errors.New("no pet set for the defence team")

func (s *Service) duelPet(ctx context.Context, charID int64) (*pet.Pet, error) {
	config, err := s.GetPetFightConfig(ctx, charID, duelConfig)
	if err != nil {
		return nil, fmt.Errorf("read the defence team: %w", err)
	}
	team, _ := config[duelTeam].(map[string]interface{})
	petID := firstConfiguredPetID(team)
	if petID == 0 {
		return nil, ErrNoDuelPet
	}
	fighter, err := s.petRepo.FindByID(ctx, petID)
	if err != nil {
		return nil, fmt.Errorf("read the defence pet: %w", err)
	}
	if fighter.CharacterID != charID {
		return nil, ErrNoDuelPet
	}
	return fighter, nil
}

func (s *Service) HasDuelPet(ctx context.Context, charID int64) error {
	_, err := s.duelPet(ctx, charID)
	return err
}

func (s *Service) Duel(ctx context.Context, attackerID, defenderID int64) (bool, error) {
	attacker, err := s.duelPet(ctx, attackerID)
	if err != nil {
		return false, err
	}
	defender, err := s.duelPet(ctx, defenderID)
	if errors.Is(err, ErrNoDuelPet) {
		return true, nil
	}
	if err != nil {
		return false, err
	}
	return s.simulator.SimulateBattle(attacker, defender, 0, 0).AttackerWon, nil
}
