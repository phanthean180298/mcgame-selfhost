// Open-sourced by BaoLT

// SpeedUp spends shards of the star's own palace (items 3316 to 3327) on a running
// upgrade. Each shard takes five minutes off, as MINUS_TIME_PER_ITEM of the client's
// StarSpeedUpPanel says. With useAll the whole stack is offered. No more shards are
// taken than the remaining time needs.
package star

import (
	"context"
	"errors"
	"fmt"

	pkgerrors "mcgame-server/pkg/errors"
)

const speedUpMsPerItem = 300000

type SpeedUpRequest struct {
	StarType int
	UseAll   bool
	Quantity int
	ItemID   int64
}

func (s *Service) SpeedUp(ctx context.Context, charID int64, req SpeedUpRequest) (StarsState, int, error) {
	if !validStarType(req.StarType) {
		return nil, 0, ErrInvalidStarType
	}
	if s.itemService == nil {
		return nil, 0, fmt.Errorf("star speedup: item service not configured")
	}
	s.mu.Lock()
	defer s.mu.Unlock()

	state, err := s.Load(ctx, charID)
	if err != nil {
		return nil, 0, err
	}
	slot := state[req.StarType]
	if slot == nil || slot.FinishDate <= 0 {
		return nil, 0, ErrNoUpgradeInProgress
	}
	shard, err := s.itemService.GetItemByID(ctx, charID, req.ItemID)
	if err != nil || shard == nil || shard.TemplateID != starSpeedUpItemIDs[req.StarType] {
		return nil, 0, ErrNoUpgradeItemForStar
	}
	used := shardsToUse(req, shard.StackCount, slot.FinishDate-s.now().UnixMilli())
	if used <= 0 {
		return state, 0, nil
	}
	if _, _, err := s.itemService.ConsumeItemStackByID(ctx, charID, shard.ID, used); err != nil {
		if errors.Is(err, pkgerrors.ErrInsufficientFunds) {
			return nil, 0, ErrInsufficientSpeedItems
		}
		return nil, 0, fmt.Errorf("star speedup: consume item: %w", err)
	}
	slot.FinishDate -= int64(used) * speedUpMsPerItem
	if err := s.save(ctx, charID, state); err != nil {
		return nil, 0, err
	}
	return state, used, nil
}

func shardsToUse(req SpeedUpRequest, stack int, remainingMs int64) int {
	if remainingMs <= 0 {
		return 0
	}
	needed := int((remainingMs + speedUpMsPerItem - 1) / speedUpMsPerItem)
	if req.UseAll {
		return min(stack, needed)
	}
	return min(req.Quantity, needed)
}
