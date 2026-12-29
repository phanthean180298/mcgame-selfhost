// What the next awakening costs when the missing stones are bought. The reasons that would refuse it come back as errors.
package awaken

import (
	"context"
	"fmt"

	"mcgame-server/internal/domain/autorise"
)

func (s *Service) AutoRise(ctx context.Context, charID int64) (autorise.View, error) {
	if s.charRepo == nil || s.items == nil {
		return autorise.View{}, ErrServiceNotConfigured
	}
	char, err := s.charRepo.FindByID(ctx, charID)
	if err != nil {
		return autorise.View{}, fmt.Errorf("awaken: load character: %w", err)
	}
	if char == nil {
		return autorise.View{}, ErrCharacterMissing
	}
	level, err := s.awakenLevel(ctx, charID)
	if err != nil {
		return autorise.View{}, err
	}
	view := autorise.View{Level: level, Most: AwakenEdge, Purse: char.Gold}
	if view.Done() {
		return view, nil
	}
	row := s.gameData.GetAwakening(level + 1)
	if row == nil {
		return view, ErrAwakenRowMissing
	}
	if char.Level < int(row.ReqLevel) {
		return view, ErrReqLevelNotMet
	}
	if char.Money < int64(row.Money) {
		return view, ErrInsufficientMoney
	}
	have, err := s.items.CountCarriedItemsByTemplateID(ctx, charID, AwakenItemID)
	if err != nil {
		return view, fmt.Errorf("awaken: count item %d: %w", AwakenItemID, err)
	}
	state, err := s.loadState(ctx, charID)
	if err != nil {
		return view, err
	}
	view.Price = int64(max(int(row.ItemNum)-have, 0)) * AwakenBuyGoldPerItem
	view.Mark = fmt.Sprint(level, state.AwakenAdd)
	return view, nil
}
