// How many bag places a character has opened. Gear taken off a pet must not land on a closed page.
package pet

import (
	"context"

	domainitem "mcgame-server/internal/domain/item"
)

func (s *Service) openBagPlaces(ctx context.Context, charID int64) int {
	if s.charRepo == nil {
		return domainitem.DefaultBagSlots
	}
	char, err := s.charRepo.FindByID(ctx, charID)
	if err != nil || char == nil {
		return domainitem.DefaultBagSlots
	}
	if places := char.MaxBagSlots(); places > 0 {
		return places
	}
	return domainitem.DefaultBagSlots
}
