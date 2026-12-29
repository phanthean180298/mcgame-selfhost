// A pet that belongs to nobody while it waits in a mail, as the client shows it.
package pet

import (
	"context"

	domainpet "mcgame-server/internal/domain/pet"
)

func (s *Service) Describe(ctx context.Context, p *domainpet.Pet) map[string]interface{} {
	s.enrichPet(ctx, p)
	return p.ToDTO()
}
