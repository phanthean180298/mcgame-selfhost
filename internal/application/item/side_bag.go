// The side bag of the original is gone, as the owner decided on 25 December 2026. What still lies in it moves to the bag
// at sign-in. What finds no room stays where it is and is tried again at the next sign-in. A negative place belongs to
// a swap of pet gear that is under way and is left alone.
package item

import (
	"context"
	"errors"

	"mcgame-server/internal/domain/item"
	pkgerrors "mcgame-server/pkg/errors"
)

func (s *Service) EmptySideBag(ctx context.Context, charID int64) error {
	things, err := s.itemRepo.FindByCharacterAndSlotType(ctx, charID, item.SlotTypeTempBag)
	if err != nil {
		return err
	}
	for _, thing := range things {
		if thing.SlotIndex < 0 {
			continue
		}
		place, err := s.FirstFreeSlot(ctx, charID, item.SlotTypeBag)
		if errors.Is(err, pkgerrors.ErrInventoryFull) {
			return nil
		}
		if err != nil {
			return err
		}
		if err := s.itemRepo.MoveItem(ctx, thing.ID, item.SlotTypeBag, place); err != nil {
			return err
		}
	}
	return nil
}
