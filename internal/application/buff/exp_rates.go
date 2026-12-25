// Buffs that multiply battle experience, with the rates their original descriptions state. Two of them
// running together do not multiply each other: the higher rate counts, for the character and for the pet
// each on its own.
package buff

import (
	"context"

	"go.uber.org/zap"
)

const (
	ExpHalfMore   = 281
	ExpTriple     = 762
	ExpFourfold   = 763
	ExpFivefold   = 764
	PetExpTriple  = 1538
	ExpMooncake   = 2709
	normalExpRate = 1.0
)

type expRate struct{ character, pet float64 }

var expRates = map[int]expRate{
	ExpHalfMore:  {1.5, 1.5},
	ExpTriple:    {3, 3},
	ExpFourfold:  {4, 4},
	ExpFivefold:  {5, 5},
	PetExpTriple: {1, 3},
	ExpMooncake:  {4, 4},
}

func (s *Service) ExpRates(ctx context.Context, characterID int64) (character, pet float64) {
	character, pet = normalExpRate, normalExpRate
	if s == nil {
		return character, pet
	}
	active, err := s.ListActive(ctx, characterID)
	if err != nil {
		s.logger.Warn("buff: experience rates failed", zap.Int64("character_id", characterID), zap.Error(err))
		return character, pet
	}
	for _, b := range active {
		if rate, ok := expRates[b.BuffID]; ok {
			character, pet = max(character, rate.character), max(pet, rate.pet)
		}
	}
	return character, pet
}
