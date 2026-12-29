// What the next level of one talent place costs in gold. The reasons that would refuse it come back as errors.
package pettalent

import (
	"context"
	"fmt"
	"math"

	"mcgame-server/internal/domain/autorise"
)

func (s *Service) AutoRise(ctx context.Context, charID int64, sid int) (autorise.View, error) {
	index := slotIndexOf(sid)
	if pageOf(sid) < 1 || pageOf(sid) > 4 || index < minSlotIndex || index > maxSlotIndex {
		return autorise.View{}, ErrInvalidSlot
	}
	state, err := s.loadState(ctx, charID)
	if err != nil {
		return autorise.View{}, err
	}
	char, err := s.loadChar(ctx, charID)
	if err != nil {
		return autorise.View{}, err
	}
	level := s.talentLevel(state.Tal[sid])
	view := autorise.View{Level: level, Most: maxSlotLevel, Purse: char.Gold, Mark: fmt.Sprint(state.Tal[sid])}
	if view.Done() {
		return view, nil
	}
	next := s.slotRecord(sid, level+1)
	if next == nil {
		return view, ErrTalentNotFound
	}
	if err := s.checkSocketUnlock(state, sid); err != nil {
		return view, err
	}
	if char.Level < int(next.Rlv) {
		return view, ErrLevelTooLow
	}
	view.Price = int64(math.Ceil(next.UpExp * goldRate))
	return view, nil
}
