// Evolution of a pet into its divine form and the feather stages after it.
package pet

import (
	"context"
	"errors"

	domainpet "mcgame-server/internal/domain/pet"
)

var ErrCannotEvolve = errors.New("pet cannot evolve")

func (s *Service) FindOwnedPet(ctx context.Context, charID, petID int64) (*domainpet.Pet, error) {
	return s.getPetAndValidate(ctx, charID, petID)
}

func (s *Service) Evolve(ctx context.Context, p *domainpet.Pet, templateID int) error {
	if _, done := p.Feather(); done || !p.IsBound() || s.gameDataManager == nil || s.gameDataManager.GetCreature(templateID) == nil {
		return ErrCannotEvolve
	}
	p.TemplateID = templateID
	p.SetFeather(domainpet.FeatherStage{})
	return s.saveGrown(ctx, p)
}

func (s *Service) SetFeatherStage(ctx context.Context, p *domainpet.Pet, stage domainpet.FeatherStage) error {
	p.SetFeather(stage)
	return s.saveGrown(ctx, p)
}

func (s *Service) saveGrown(ctx context.Context, p *domainpet.Pet) error {
	s.enrichPetPreservingVitals(ctx, p)
	return s.petRepo.Save(ctx, p)
}
