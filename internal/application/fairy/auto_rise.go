// What the next cultivation of a fairy costs in gold. It ends for the day when the cultivations of the day are used.
package fairy

import (
	"context"
	"fmt"

	"mcgame-server/internal/domain/autorise"
)

func (s *Service) AutoRise(ctx context.Context, charID, fairyID int64) (autorise.View, error) {
	state, err := s.loadState(ctx, charID)
	if err != nil {
		return autorise.View{}, err
	}
	f, ok := state.fairy(fairyID)
	if !ok {
		return autorise.View{}, ErrFairyMissing
	}
	char, err := s.loadChar(ctx, charID)
	if err != nil {
		return autorise.View{}, err
	}
	s.refreshDaily(f)
	view := autorise.View{Level: gexpToLv(f.Gexp), Most: FairyGrowLevel, Price: GrowCostGold, Purse: char.Gold, Mark: fmt.Sprint(f.Gexp, f.Gnum)}
	if !view.Done() && f.Gnum <= 0 {
		return view, ErrNoCultivations
	}
	return view, nil
}
