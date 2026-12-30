// Currency, and at most one bag item and one pet, taken from an online player in a single step. ItemCount 0 is the
// whole stack. EarnMoney is silver the store paid for it. Points are what the store wrote for the player in the same step, so memory only follows.
// Taken is what left the player: Item as it was before, Left what stays of the stack, and the wallet afterwards. A Refusal is an error in words for the player.
package grant

import (
	"context"
	"errors"

	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/domain/pet"
)

var (
	ErrTooPoor   = errors.New("the player cannot pay this")
	ErrItemBound = errors.New("the item is bound to the player")
	ErrPetsFull  = errors.New("the player has no place for another pet")
)

type Refusal string

func (r Refusal) Error() string { return string(r) }

type Spend struct {
	CharacterID int64
	Money       int64
	Gold        int64
	ItemID      int64
	ItemCount   int
	BoundToo    bool
	PetID       int64
	PointType   int
	Points      int64
	EarnMoney   int64
}

type Taken struct {
	Item  *item.Item
	Left  *item.Item
	Pet   *pet.Pet
	Money int64
	Gold  int64
}

type SpendStore func(ctx context.Context, taken Taken) error
