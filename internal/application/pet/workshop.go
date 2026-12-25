// Saves what the pet workshop did. Material pets go first, so a failure can never leave both the result and the material.
package pet

import (
	"context"
	"errors"

	domainpet "mcgame-server/internal/domain/pet"
)

var ErrUnfitMaterial = errors.New("pet cannot be used as material")

func (s *Service) SaveWorked(ctx context.Context, p *domainpet.Pet) error {
	return s.saveGrown(ctx, p)
}

func (s *Service) Materials(ctx context.Context, charID int64, main *domainpet.Pet, ids []int64) ([]*domainpet.Pet, error) {
	seen := map[int64]bool{main.ID: true}
	materials := make([]*domainpet.Pet, 0, len(ids))
	for _, id := range ids {
		if seen[id] {
			return nil, ErrUnfitMaterial
		}
		seen[id] = true
		material, err := s.getPetAndValidate(ctx, charID, id)
		if err != nil {
			return nil, err
		}
		if !material.CanBeMaterial() {
			return nil, ErrUnfitMaterial
		}
		materials = append(materials, material)
	}
	return materials, nil
}

func (s *Service) UseUp(ctx context.Context, materials []*domainpet.Pet) error {
	for _, material := range materials {
		if err := s.petRepo.Delete(ctx, material.ID); err != nil {
			return err
		}
		s.leaveGuards(ctx, material.CharacterID, material.ID)
	}
	return nil
}
