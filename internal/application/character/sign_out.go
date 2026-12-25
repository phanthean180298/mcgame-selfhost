// The moment a character leaves is where its time away begins. Time away that was not exchanged for experience is
// kept, so the moment is set that much earlier.
package character

import (
	"context"
	"time"
)

func (s *Service) SignOut(ctx context.Context, characterID int64, unclaimedAway time.Duration) error {
	char, err := s.repo.FindByID(ctx, characterID)
	if err != nil {
		return err
	}
	char.LastActive = time.Now().Add(-max(unclaimedAway, 0))
	return s.repo.Update(ctx, char)
}
