// Currency and items handed to one online player in a single step, by mail, gift code or reward.
// PointCost is what the player pays for it, in points of the kind PointType; Points is what is left of them.
// CostMoney and CostGold are paid from the wallet the player had before.
package grant

import (
	"context"
	"errors"

	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/domain/pet"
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
	Pet         *pet.Pet
	CostMoney   int64
	CostGold    int64
	PointType   int
	PointCost   int64
}

type Outcome struct {
	Items []*item.Item
	Pet   *pet.Pet
	Money int64
	Gold  int64

	Points int64
}

type StoreFunc func(ctx context.Context, items []*item.Item) error
