// Vigor is full again at the first login of a game day (Vietnam time), as the client text says.
// The original also returns some while online but gives no amount, so that is not done.
package character

import (
	"context"
	"fmt"
	"time"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/gamedata/models"
)

type VigorRefiller interface {
	RefillVigor(ctx context.Context, characterID int64, day string) (bool, error)
}

func (s *Service) SetVigorRefiller(refiller VigorRefiller) {
	s.vigorRefiller = refiller
}

func (s *Service) RefillVigorOnNewDay(ctx context.Context, char *character.Character, now time.Time) error {
	if s.vigorRefiller == nil {
		return nil
	}
	refilled, err := s.vigorRefiller.RefillVigor(ctx, char.ID, now.In(models.GameTimezone).Format(time.DateOnly))
	if err != nil {
		return fmt.Errorf("refill vigor: %w", err)
	}
	if !refilled {
		return nil
	}
	char.Vigor = char.MaxVigor
	return s.repo.Update(ctx, char)
}
