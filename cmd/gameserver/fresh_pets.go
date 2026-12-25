// Pets read for a pet arena or carve space fight, with their stats worked out again. The saved stats miss what
// changed since the pet was last saved, such as a stone set in its worn equipment or a guard put at its place.
package main

import (
	"context"

	apppet "mcgame-server/internal/application/pet"
	domainpet "mcgame-server/internal/domain/pet"
)

type freshPets struct {
	domainpet.Repository
	service *apppet.Service
}

func (f freshPets) FindByID(ctx context.Context, id int64) (*domainpet.Pet, error) {
	return f.service.FreshPet(ctx, id)
}
