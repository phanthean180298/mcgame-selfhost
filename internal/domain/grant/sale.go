// One bag item given back to a shop for silver. StackCount is the count the price was worked out for.
package grant

import (
	"context"
	"errors"

	"mcgame-server/internal/domain/item"
)

var ErrItemChanged = errors.New("the item is no longer the same")

type Sale struct {
	CharacterID int64
	ItemID      int64
	StackCount  int
	Money       int64
	MoneyBind   int64
}

type SaleOutcome struct {
	Item      *item.Item
	Money     int64
	MoneyBind int64
}

type SaleStore func(ctx context.Context, sale Sale) error
