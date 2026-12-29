// What the next practice of one circle costs in gold.
package prabuff

import (
	"context"
	"fmt"

	"mcgame-server/internal/domain/autorise"
)

func (s *Service) AutoRise(ctx context.Context, charID int64, praType int) (autorise.View, error) {
	if !validPraType(praType) {
		return autorise.View{}, ErrInvalidPraType
	}
	state, err := s.loadState(ctx, charID)
	if err != nil {
		return autorise.View{}, err
	}
	char, err := s.loadChar(ctx, charID)
	if err != nil {
		return autorise.View{}, err
	}
	track := state.track(praType)
	view := autorise.View{Level: track.Level, Most: MaxLevel, Price: goldCost, Purse: char.Gold, Mark: fmt.Sprint(track.Level, track.Exp)}
	if !view.Done() && char.RebirthLvl < levelLimit[track.Level] {
		return view, ErrRankTooLow
	}
	return view, nil
}
