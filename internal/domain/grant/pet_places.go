// More places for pets, opened by an online player in a single step. Books lying in the bag pay first, one for a place, and gold for the rest.
// The player has seen From, Books and Cost in a question before; when one of them is not true any more, nothing is taken. So the same request sent twice counts once.
package grant

import "errors"

var ErrPlacesChanged = errors.New("the places, the books or the price are not what the player agreed to")

type PetPlaces struct {
	CharacterID int64
	From        int
	To          int
	Most        int
	Books       int
	BookID      int
	Cost        int64
	FreeGold    bool
}

type BookPile struct {
	ID   int64
	SID  int
	Left int
}

type PetPlacesOpened struct {
	Places int
	Piles  []BookPile
	Gold   int64
}
