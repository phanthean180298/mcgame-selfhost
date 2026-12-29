// Currency, and at most one bag item and one pet, taken from an online player in a single step.
// Taken is what left the player, and the wallet afterwards. A Refusal is an error in words for the player.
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
	PetID       int64
}

type Taken struct {
	Item  *item.Item
	Pet   *pet.Pet
	Money int64
	Gold  int64
}

type SpendStore func(ctx context.Context, taken Taken) error
