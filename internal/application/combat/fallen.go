// Nobody goes into a battle fallen. A character that lost a battle lies at zero health until it gets up with a
// Hình Nhân or at the safe place, and every way into a battle asks here first. Without this the battle began
// with a character that could not act.
package combat

import (
	"context"

	domainpet "mcgame-server/internal/domain/pet"
	pkgerrors "mcgame-server/pkg/errors"
)

func (s *Service) allStanding(ctx context.Context, charIDs ...int64) error {
	for _, id := range charIDs {
		char, err := s.charRepo.FindByID(ctx, id)
		if err != nil {
			return err
		}
		if char.CurrentHP <= 0 {
			return pkgerrors.ErrCharacterFallen
		}
	}
	return nil
}

func petVitalsAtStart(p *domainpet.Pet) (int, int) {
	if p.CurrentHP <= 0 {
		return p.MaxHP, p.MaxMP
	}
	return p.CurrentHP, p.CurrentMP
}
