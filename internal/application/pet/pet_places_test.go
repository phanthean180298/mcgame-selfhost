// The service takes only the price it asks itself, whatever the client sends.
package pet

import (
	"context"
	"errors"
	"testing"

	"mcgame-server/internal/domain/grant"

	"go.uber.org/zap"
)

type placeOpenerStub struct{ asked []grant.PetPlaces }

func (s *placeOpenerStub) CountInBag(int64, int) (int, error) { return 0, nil }

func (s *placeOpenerStub) OpenPetPlaces(_ context.Context, want grant.PetPlaces) (*grant.PetPlacesOpened, error) {
	s.asked = append(s.asked, want)
	return &grant.PetPlacesOpened{Places: want.To}, nil
}

func TestOpenPetPlaces_PriceIsTheOneOfTheServer(t *testing.T) {
	cases := map[string]struct {
		from, to, books int
		cost            int64
		want            error
	}{
		"row by gold":    {6, 12, 0, 120, nil},
		"some books":     {6, 12, 4, 40, nil},
		"books only":     {6, 12, 6, 0, nil},
		"cheaper":        {6, 12, 0, 20, grant.ErrPlacesChanged},
		"free":           {6, 12, 0, 0, grant.ErrPlacesChanged},
		"too many books": {6, 12, 7, -20, grant.ErrInvalid},
		"backwards":      {12, 6, 0, -120, grant.ErrInvalid},
		"past the end":   {6, 721, 0, 14300, grant.ErrInvalid},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			stub := &placeOpenerStub{}
			service := NewService(nil, zap.NewNop())
			service.SetPlaceOpener(stub)
			_, err := service.OpenPetPlaces(context.Background(), 1, tc.from, tc.to, tc.books, tc.cost, true)
			if !errors.Is(err, tc.want) {
				t.Fatalf("error = %v, want %v", err, tc.want)
			}
			if (len(stub.asked) == 1) != (tc.want == nil) {
				t.Fatalf("asked %d times", len(stub.asked))
			}
		})
	}
}
