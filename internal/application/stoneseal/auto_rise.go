// What the next level of the seal on one piece costs in gold.
package stoneseal

import (
	"context"
	"fmt"

	"mcgame-server/internal/domain/autorise"
)

func (s *Service) AutoRise(ctx context.Context, charID int64, equipSid int) (autorise.View, error) {
	if err := validateEquip(equipSid); err != nil {
		return autorise.View{}, err
	}
	state, err := s.loadState(ctx, charID)
	if err != nil {
		return autorise.View{}, err
	}
	char, err := s.loadChar(ctx, charID)
	if err != nil {
		return autorise.View{}, err
	}
	level := state.entry(equipSid).Lvl
	return autorise.View{Level: level, Most: MaxSealLevel, Price: int64(costAt(succinctGoldCost, level)), Purse: char.Gold, Mark: fmt.Sprint(level)}, nil
}
