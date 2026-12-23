// Currency and items handed to one online player in a single step, by mail, gift code or reward.
package grant

import (
	"context"
	"errors"

	"mcgame-server/internal/domain/item"
)

var (
	ErrOffline = errors.New("the player is not in the game")
	ErrBagFull = errors.New("the bag has no room")
	ErrInvalid = errors.New("the amount to give is not valid")
)

type Assets struct {
	CharacterID int64
	Money       int64
	Gold        int64
	Items       []*item.Item
}

type Outcome struct {
	Items []*item.Item
	Money int64
	Gold  int64
}

type StoreFunc func(ctx context.Context, items []*item.Item) error
