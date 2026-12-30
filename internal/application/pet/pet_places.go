// Opening many pet places at once from the bag of our web client. A book 326 opens one place, as in the original,
// and a missing book costs what the original asks for it: the gold in the row of the book, 20, bound or free.
// The client first asks for the numbers, shows them, and sends back what the player agreed to.
package pet

import (
	"context"

	"mcgame-server/internal/domain/grant"
	domainpet "mcgame-server/internal/domain/pet"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

type PlaceOpener interface {
	CountInBag(charID int64, template int) (int, error)
	OpenPetPlaces(ctx context.Context, want grant.PetPlaces) (*grant.PetPlacesOpened, error)
}

type PlaceNumbers struct {
	Open  int
	Most  int
	Books int
	Price int
}

func (s *Service) SetPlaceOpener(opener PlaceOpener) { s.placeOpener = opener }

func (s *Service) PetPlaces(ctx context.Context, charID int64) (PlaceNumbers, error) {
	if s.placeOpener == nil {
		return PlaceNumbers{}, pkgerrors.ErrSystemError
	}
	open, err := s.GetPetSlotCount(ctx, charID)
	if err != nil {
		return PlaceNumbers{}, err
	}
	books, err := s.placeOpener.CountInBag(charID, petSlotOpenItemID)
	if err != nil {
		return PlaceNumbers{}, err
	}
	return PlaceNumbers{Open: open, Most: domainpet.MaxPets, Books: books, Price: s.petSlotOpenCost()}, nil
}

func (s *Service) OpenPetPlaces(ctx context.Context, charID int64, from, to, books int, cost int64, freeGold bool) (*grant.PetPlacesOpened, error) {
	if s.placeOpener == nil {
		return nil, pkgerrors.ErrSystemError
	}
	if from < 0 || to <= from || to > domainpet.MaxPets || books < 0 || books > to-from {
		return nil, grant.ErrInvalid
	}
	if cost != int64(to-from-books)*int64(s.petSlotOpenCost()) {
		return nil, grant.ErrPlacesChanged
	}
	opened, err := s.placeOpener.OpenPetPlaces(ctx, grant.PetPlaces{
		CharacterID: charID, From: from, To: to, Most: domainpet.MaxPets, Books: books, BookID: petSlotOpenItemID, Cost: cost, FreeGold: freeGold,
	})
	if err != nil {
		return nil, err
	}
	s.logger.Info("Pet places opened",
		zap.Int64("character_id", charID),
		zap.Int("from", from),
		zap.Int("to", to),
		zap.Int("books", books),
		zap.Int64("cost", cost),
		zap.Bool("free_gold", freeGold))
	return opened, nil
}
