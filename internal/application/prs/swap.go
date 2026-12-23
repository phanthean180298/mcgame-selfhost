// Open-sourced by BaoLT

// Fragment exchange. The panel says: three different fragments give one new random
// fragment. The three places each give one piece per exchange; the quick button
// repeats this until a place is empty.
package prs

import (
	"context"
	"errors"
)

var ErrNeedThreeChips = errors.New("Cần đặt 3 Mảnh Vỡ khác nhau để đổi")

func (s *Service) SwapChip(ctx context.Context, charID int64) (*State, []ChipReward, error) {
	return s.swap(ctx, charID, false)
}

func (s *Service) SwapChipTimes(ctx context.Context, charID int64) (*State, []ChipReward, error) {
	return s.swap(ctx, charID, true)
}

func (s *Service) swap(ctx context.Context, charID int64, all bool) (*State, []ChipReward, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	state, err := s.loadState(ctx, charID)
	if err != nil {
		return nil, nil, err
	}
	times := possibleSwaps(state.ExcBag)
	if times == 0 {
		return nil, nil, ErrNeedThreeChips
	}
	if !all {
		times = 1
	}
	for pos := 1; pos <= excBagSlots; pos++ {
		slot := state.ExcBag[pos]
		slot.ChipNum -= times
		if slot.ChipNum > 0 {
			state.ExcBag[pos] = slot
			continue
		}
		delete(state.ExcBag, pos)
	}
	rewards, err := s.applyDraws(state, times)
	if err != nil {
		return nil, nil, err
	}
	if err := s.saveState(ctx, charID, state); err != nil {
		return nil, nil, err
	}
	return state, rewards, nil
}

func possibleSwaps(bag map[int]ChipSlot) int {
	kinds := map[int]bool{}
	times := 0
	for pos := 1; pos <= excBagSlots; pos++ {
		slot := bag[pos]
		if slot.ChipNum <= 0 || kinds[slot.ChipID] {
			return 0
		}
		kinds[slot.ChipID] = true
		if times == 0 || slot.ChipNum < times {
			times = slot.ChipNum
		}
	}
	return times
}
