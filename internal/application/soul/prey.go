// Open-sourced by BaoLT

// preySoul: one draw, a fast run, or a premium draw.
//
// Only crystal 1 is always lit. After each draw the next crystal may light up,
// otherwise the row falls back to crystal 1; the lit crystal is the persisted
// CrystalSid (0 means 1), so a client cannot ask for a dark one. The chances in
// crystalLightPercent are an estimate, the client only says that a better crystal
// can appear. A fast run draws with whichever crystal is lit until the holding bag
// is full or the crystals run out. A premium draw costs 200 gold instead of
// crystals, always draws from the top color and leaves the lit crystal alone. Fast
// and premium draws need VIP. Drawing needs level 80.
package soul

import (
	"context"
	"fmt"
	"math/rand"
	"time"

	domainchar "mcgame-server/internal/domain/character"
)

const (
	preyMinLevel     = 80
	premiumPreyGold  = 200
	premiumPreyIndex = 6
	topCrystal       = 5
)

var crystalLightPercent = map[int]int{1: 50, 2: 40, 3: 30, 4: 20}

type PreyMode int

const (
	PreyOnce PreyMode = iota
	PreyFast
	PreyPremium
)

type PreyResult struct {
	Draws      []map[string]any
	NewIndex   int
	Points     int64
	SpentPoint int64
	Gold       int64
	SpentGold  int64
}

func litCrystal(state *CharSoulState) int {
	return max(1, state.CrystalSid)
}

func randomBelow(rng *rand.Rand, n int) int {
	if rng == nil {
		return rand.Intn(n)
	}
	return rng.Intn(n)
}

func (s *Service) Prey(ctx context.Context, charID int64, index int, mode PreyMode, rng *rand.Rand) (*PreyResult, error) {
	char, err := s.loadChar(ctx, charID)
	if err != nil {
		return nil, err
	}
	if char.Level < preyMinLevel {
		return nil, ErrLevelTooLow
	}
	if mode != PreyOnce && char.CurrentPMLevel(time.Now()) < 1 {
		return nil, ErrVIPRequired
	}
	state, err := s.loadCharState(ctx, charID)
	if err != nil {
		return nil, err
	}
	if mode == PreyOnce && index != 1 && index != litCrystal(state) {
		if _, known := crystalCost(index); !known {
			return nil, ErrInvalidCrystal
		}
		return nil, ErrCrystalNotLit
	}
	result := &PreyResult{}
	if err := s.drawAll(char, state, index, mode, rng, result); err != nil {
		return nil, err
	}
	if err := s.charRepo.Update(ctx, char); err != nil {
		return nil, fmt.Errorf("soul: spend for prey: %w", err)
	}
	if err := s.saveCharState(ctx, charID, state); err != nil {
		return nil, err
	}
	result.Points, result.Gold = char.SoulPoints, char.Gold
	return result, nil
}

func (s *Service) drawAll(char *domainchar.Character, state *CharSoulState, index int, mode PreyMode, rng *rand.Rand, result *PreyResult) error {
	if mode != PreyFast {
		return s.drawOne(char, state, index, mode, rng, result)
	}
	for {
		err := s.drawOne(char, state, litCrystal(state), mode, rng, result)
		if err == nil {
			continue
		}
		if len(result.Draws) > 0 {
			return nil
		}
		return err
	}
}

func (s *Service) drawOne(char *domainchar.Character, state *CharSoulState, index int, mode PreyMode, rng *rand.Rand, result *PreyResult) error {
	slot := s.firstFreeTempSlot(state)
	if slot <= 0 {
		return ErrTempBagFull
	}
	if mode == PreyPremium {
		index = premiumPreyIndex
	}
	sid := s.rollPreySoul(index, rng)
	if sid <= 0 {
		return ErrEmptyPool
	}
	if mode == PreyPremium {
		if char.Gold < premiumPreyGold {
			return ErrInsufficientGold
		}
		char.Gold -= premiumPreyGold
		result.SpentGold += premiumPreyGold
		result.NewIndex = litCrystal(state)
	} else {
		cost, _ := crystalCost(index)
		if char.SoulPoints < cost {
			return ErrInsufficientPoint
		}
		char.SoulPoints -= cost
		result.SpentPoint += cost
		next := 1
		if index < topCrystal && randomBelow(rng, 100) < crystalLightPercent[index] {
			next = index + 1
		}
		state.CrystalSid = crystalPersistSid(next)
		result.NewIndex = next
	}
	state.TempBag[slot] = sid
	result.Draws = append(result.Draws, map[string]any{"index": slot, "ii": sid})
	return nil
}
