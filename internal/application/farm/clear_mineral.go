// Clears a mineral from a magic estate slot without any harvest.
// A slot that is cooling down cannot be cleared, or replanting would skip the wait.
package farm

import (
	"context"
	"time"
)

func (s *MagicEstateService) ClearMineral(ctx context.Context, characterID int64, slotID int) error {
	view, err := s.GetEstateView(ctx, characterID)
	if err != nil {
		return err
	}
	slot := view.Profile.Slots[slotID]
	if slot == nil {
		return ErrMagicEstateSlotEmpty
	}
	if slot.HavestFlag && slot.CooldownEndsAt > time.Now().UnixMilli() {
		return ErrMagicEstateSlotCoolingDown
	}
	delete(view.Profile.Slots, slotID)
	return s.persistView(ctx, view)
}
