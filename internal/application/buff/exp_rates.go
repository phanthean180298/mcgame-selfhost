// Buffs that multiply battle experience, for the character and for the pet each on its own. Phan, 30 December 2026:
// the 1.5 times, the 3 times and the double of the pay officer add up, and the 5 times book multiplies that sum, so
// all four give (1.5 + 3 + 2) x 5 = 32.5 times. The 3 times book for pets is the same 3 for the pet, counted once.
// The two foods of 4 times are not part of that word: they keep the old rule, the higher of the two rates counts.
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

type expKind int

const (
	expHalfMoreKind expKind = iota
	expTripleKind
	expDoubleKind
	expKinds
)

type addedRate struct {
	kind expKind
	rate expRate
}

var addedExpRates = map[int]addedRate{
	ExpHalfMore:  {expHalfMoreKind, expRate{1.5, 1.5}},
	ExpTriple:    {expTripleKind, expRate{3, 3}},
	PetExpTriple: {expTripleKind, expRate{0, 3}},
	ExpDouble:    {expDoubleKind, expRate{doubleRate, 0}},
	PetExpDouble: {expDoubleKind, expRate{0, doubleRate}},
}

var timesExpRates = map[int]expRate{
	ExpFivefold: {5, 5},
}

var aloneExpRates = map[int]expRate{
	ExpFourfold: {4, 4},
	ExpMooncake: {4, 4},
}

func (r expRate) higher(other expRate) expRate {
	return expRate{max(r.character, other.character), max(r.pet, other.pet)}
}

func combinedExpRate(buffIDs []int) expRate {
	var added [expKinds]expRate
	times, alone := expRate{normalExpRate, normalExpRate}, expRate{normalExpRate, normalExpRate}
	for _, id := range buffIDs {
		if part, ok := addedExpRates[id]; ok {
			added[part.kind] = added[part.kind].higher(part.rate)
		}
		times, alone = times.higher(timesExpRates[id]), alone.higher(aloneExpRates[id])
	}
	sum := expRate{}
	for _, part := range added {
		sum = expRate{sum.character + part.character, sum.pet + part.pet}
	}
	sum = sum.higher(expRate{normalExpRate, normalExpRate})
	return expRate{sum.character * times.character, sum.pet * times.pet}.higher(alone)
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
	buffIDs := make([]int, 0, len(active))
	for _, b := range active {
		buffIDs = append(buffIDs, b.BuffID)
	}
	rate := combinedExpRate(buffIDs)
	return rate.character, rate.pet
}
