// Food for pets. It goes to the pet the player has out, because the client uses it like the character's own food and
// names no pet. Lengths are those of the item texts. Left out: 2663, 2671, 2678, 2679 and 2680 state no length, and
// 2665 raises the resistance against paralysis, which no fight reads yet, so it would be eaten for nothing.
package item

import (
	"context"
	"time"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	pkgerrors "mcgame-server/pkg/errors"
)

const noteNoPetOut = UseRefusal("Hãy cho một pet ra theo trước khi dùng món này")

type petFeeder interface {
	FeedActivePet(ctx context.Context, charID int64, buffID int, length time.Duration, battles int, lockedFood bool) (*domainpet.Pet, error)
}

var petFoods = map[int]longBuffRule{
	2664: {buffID: 1784, length: halfHour},
	2666: {buffID: 1786, length: halfHour},
	2667: {buffID: 1787, length: halfHour},
	2668: {buffID: 1788, length: halfHour},
	2670: {buffID: 1790, length: halfHour},
	2672: {buffID: 1792, length: halfHour},
	2673: {buffID: 1793, length: halfHour},
	2674: {buffID: 1794, length: halfHour},
	2703: {buffID: 1869, length: halfHour},
	2713: {buffID: 1872, length: halfHour},
	2714: {buffID: 1871, length: halfHour},
	3476: {buffID: 2376, length: halfHour},
	5001: {buffID: 70002, battles: foodBattles},
}

func (s *Service) feedPet(ctx context.Context, char *character.Character, it *domainitem.Item, food longBuffRule) (*ItemEffectResult, error) {
	feeder, ok := s.petService.(petFeeder)
	if !ok {
		return nil, pkgerrors.ErrCannotUseItem
	}
	pet, err := feeder.FeedActivePet(ctx, char.ID, food.buffID, food.length, food.battles, it.IsBound)
	if err != nil {
		return nil, err
	}
	if pet == nil {
		return nil, noteNoPetOut
	}
	result := NewEffectResult()
	result.UpdatedPets = []*domainpet.Pet{pet}
	return result, nil
}
