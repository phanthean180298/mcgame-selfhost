// Open-sourced by BaoLT

// What a star change costs. The panel writes the price in silver, which is taken from
// the kind of silver the player chose in the settings: 2 is free silver, anything else
// is bound silver. Changes of one player's stars must not overlap, so every change
// holds the lock of the service.
package star

import (
	"context"
	"fmt"
	"math"

	domainchar "mcgame-server/internal/domain/character"
)

const freeSilver = 2

func silverOf(char *domainchar.Character) *int64 {
	if char.SelectedMoneyType == freeSilver {
		return &char.Money
	}
	return &char.MoneyBind
}

func (s *Service) canPay(ctx context.Context, charID, cost int64) (*domainchar.Character, error) {
	char, err := s.charRepo.FindByID(ctx, charID)
	if err != nil {
		return nil, err
	}
	if char == nil {
		return nil, ErrCharacterNotFound
	}
	if *silverOf(char) < cost {
		return nil, ErrInsufficientSilver
	}
	return char, nil
}

func (s *Service) pay(ctx context.Context, char *domainchar.Character, cost int64) error {
	if cost <= 0 {
		return nil
	}
	*silverOf(char) -= cost
	if err := s.charRepo.Update(ctx, char); err != nil {
		return fmt.Errorf("star: deduct silver: %w", err)
	}
	return nil
}

func (s *Service) Balances(ctx context.Context, charID int64) (map[string]interface{}, error) {
	char, err := s.charRepo.FindByID(ctx, charID)
	if err != nil {
		return nil, err
	}
	if char == nil {
		return nil, ErrCharacterNotFound
	}
	return map[string]interface{}{"money": char.Money, "moneyBind": char.MoneyBind}, nil
}

func (s *Service) completeLevel(slot *StarSlot) {
	slot.Level++
	slot.FinishDate = 0
	slot.Tid = templateIDForLevel(s.gameDataManager, slot.Type, slot.Level)
}

func roundAddition(value float64) float64 {
	return math.Round(value*100) / 100
}
