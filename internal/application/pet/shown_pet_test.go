package pet

import (
	"context"
	"sync"
	"testing"

	domainpet "mcgame-server/internal/domain/pet"
)

type sharedPetRepo struct {
	domainpet.Repository
	pet *domainpet.Pet
}

func (r *sharedPetRepo) FindFollowingPet(context.Context, int64) (*domainpet.Pet, error) {
	return r.pet, nil
}

func TestManyPlayersSeeOnePetAtOnce(t *testing.T) {
	service, _ := guardTestService(t, fullGuard())
	repo := &sharedPetRepo{pet: &domainpet.Pet{ID: 8, CharacterID: 1, TemplateID: 7, GrowRate: 2.6, Level: 50, IsFollowing: true}}
	repo.pet.RecalculateStats()
	service.petRepo = repo
	kept := repo.pet.Property
	var viewers sync.WaitGroup
	for range 50 {
		viewers.Go(func() {
			for range 20 {
				shown, err := service.GetFollowingPet(context.Background(), 1)
				if err != nil || shown == repo.pet || shown.ToSceneDTO() == nil {
					t.Error("a viewer got no pet of its own", err)
				}
			}
		})
	}
	viewers.Wait()
	if len(repo.pet.Property) != len(kept) {
		t.Fatal("looking at a pet changed it")
	}
}
