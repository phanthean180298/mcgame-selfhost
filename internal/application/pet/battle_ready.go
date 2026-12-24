// The stats a pet takes into a battle are worked out anew from its skills, gear and
// features, so a battle never starts with the numbers of the last save.
package pet

import (
	"context"

	domainpet "mcgame-server/internal/domain/pet"
)

func (s *Service) ReadyForBattle(ctx context.Context, p *domainpet.Pet) *domainpet.Pet {
	ready := s.enrichPetPreservingVitals(ctx, p)
	if ready == nil {
		return nil
	}
	ready.CurrentHP = min(ready.CurrentHP, ready.MaxHP)
	ready.CurrentMP = min(ready.CurrentMP, ready.MaxMP)
	return ready
}
