// Open-sourced by BaoLT

// Puts the stone from an opened bag into the stone bag. Without a property the kind is
// drawn evenly among the stones of that level.
package petstone

import (
	"context"
	"sort"

	appitem "mcgame-server/internal/application/item"
	"mcgame-server/internal/gamedata/models"
)

func (s *Service) GrantStone(ctx context.Context, charID int64, spec appitem.StoneSpec) (appitem.GrantedStone, error) {
	pool := make([]*models.PetStoneTemplate, 0)
	for _, stone := range s.gameData.GetAllPetStones() {
		if int(stone.Level) != spec.Level || int(stone.EnergyFlag) == 1 {
			continue
		}
		if spec.PropType == 0 || int(stone.PropType) == spec.PropType {
			pool = append(pool, stone)
		}
	}
	if len(pool) == 0 {
		return appitem.GrantedStone{}, ErrStoneNotFound
	}
	sort.Slice(pool, func(i, j int) bool { return pool[i].ID < pool[j].ID })
	stone := pool[s.rng(len(pool))]
	if _, err := s.AddStoneToBag(ctx, charID, int(stone.ID), 1); err != nil {
		return appitem.GrantedStone{}, err
	}
	return appitem.GrantedStone{Name: stone.Name}, nil
}
