// Calling a battle pet above its owner, releasing pets with souls, and what a released pet leaves behind.
package pet

import (
	"context"
	"errors"
	"testing"

	"mcgame-server/internal/domain/character"
	domainpet "mcgame-server/internal/domain/pet"

	"go.uber.org/zap"
)

type fakeSouls map[int64]map[string]interface{}

func (f fakeSouls) PetSoulInfo(_ context.Context, petID int64) map[string]interface{} {
	return map[string]interface{}{"data": f[petID]}
}

func summonService(ownerLevel int, guards map[string]interface{}, pets ...*domainpet.Pet) (*Service, *petGuardPetRepo, *petGuardCharacterRepo) {
	repo := &petGuardPetRepo{pets: map[int64]*domainpet.Pet{}}
	for _, p := range pets {
		repo.pets[p.ID] = p
	}
	chars := &petGuardCharacterRepo{characters: map[int64]*character.Character{
		1: {ID: 1, Level: ownerLevel, PetGuardData: map[string]interface{}{"petData": guards}},
	}}
	service := NewService(repo, zap.NewNop())
	service.SetCharacterRepository(chars)
	return service, repo, chars
}

func TestChangeState_BattlePetAtMostFiveLevelsAhead(t *testing.T) {
	for _, tc := range []struct {
		name     string
		petLevel int
		want     error
	}{{"five ahead", 45, nil}, {"six ahead", 46, ErrPetTooStrong}} {
		t.Run(tc.name, func(t *testing.T) {
			service, _, _ := summonService(40, nil, &domainpet.Pet{ID: 7, CharacterID: 1, Level: tc.petLevel, Life: 100, Property: map[string]interface{}{}})
			_, err := service.ChangeState(context.Background(), 1, 7, int(domainpet.PetStateBattle))
			if !errors.Is(err, tc.want) {
				t.Fatalf("error = %v, want %v", err, tc.want)
			}
		})
	}
}

func TestDeletePet_WithSoulsIsRefused(t *testing.T) {
	service, repo, _ := summonService(40, nil, &domainpet.Pet{ID: 7, CharacterID: 1, Property: map[string]interface{}{}})
	service.SetSoulProvider(fakeSouls{7: {"1": map[string]interface{}{"id": 5}}})
	if err := service.DeletePet(context.Background(), 1, 7); !errors.Is(err, ErrPetHasSouls) {
		t.Fatalf("error = %v, want %v", err, ErrPetHasSouls)
	}
	if repo.pets[7] == nil {
		t.Fatal("the pet and its souls are gone")
	}
}

func TestReleasedPetsLeaveTheGuard(t *testing.T) {
	for _, tc := range []struct {
		name    string
		release func(*Service, *domainpet.Pet) error
	}{
		{"deleted", func(s *Service, p *domainpet.Pet) error { return s.DeletePet(context.Background(), 1, p.ID) }},
		{"used up", func(s *Service, p *domainpet.Pet) error { return s.UseUp(context.Background(), []*domainpet.Pet{p}) }},
	} {
		t.Run(tc.name, func(t *testing.T) {
			gone := &domainpet.Pet{ID: 7, CharacterID: 1, Property: map[string]interface{}{}}
			service, _, _ := summonService(60, map[string]interface{}{"2": 7, "11": 8}, gone)
			if !service.StandingPets(context.Background(), 1)[7] {
				t.Fatal("the pet should stand on a war beast first")
			}
			if err := tc.release(service, gone); err != nil {
				t.Fatal(err)
			}
			_, state, err := service.loadPetGuardCharacterState(context.Background(), 1)
			if err != nil {
				t.Fatal(err)
			}
			if state.hasPet(7) || !state.hasPet(8) {
				t.Fatalf("guard places after release = %v", state.PetData)
			}
		})
	}
}
