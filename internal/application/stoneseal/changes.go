// What a call changed in the bag. The handler asks for the list with WithChanges and shows
// the player every stack that came, shrank or went.
package stoneseal

import (
	"context"

	domainitem "mcgame-server/internal/domain/item"
)

type BagChange struct {
	Item    *domainitem.Item
	Deleted bool
}

type changesKey struct{}

func WithChanges(ctx context.Context) (context.Context, *[]BagChange) {
	changes := &[]BagChange{}
	return context.WithValue(ctx, changesKey{}, changes), changes
}

func noteChange(ctx context.Context, item *domainitem.Item, deleted bool) {
	if changes, ok := ctx.Value(changesKey{}).(*[]BagChange); ok && item != nil {
		*changes = append(*changes, BagChange{Item: item, Deleted: deleted})
	}
}

func (s *Service) consumeOne(ctx context.Context, charID, itemID int64) error {
	item, deleted, err := s.items.ConsumeItemStackByID(ctx, charID, itemID, 1)
	if err != nil {
		return err
	}
	noteChange(ctx, item, deleted)
	return nil
}
