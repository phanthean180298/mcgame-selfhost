// A pet book passes its lock on to the pet it gives.
package item

import (
	"context"
	"testing"

	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

type creBookPetService struct{ petFuncTestPetService }

func (s *creBookPetService) ContractPets(context.Context, int64, []int) ([]*domainpet.Pet, error) {
	return []*domainpet.Pet{{ID: 1}}, nil
}

func (s *creBookPetService) ContractLockedPets(context.Context, int64, []int) ([]*domainpet.Pet, error) {
	p := &domainpet.Pet{ID: 1}
	p.LockBySpending(true)
	return []*domainpet.Pet{p}, nil
}

func TestCreBook_PassesItsLockOn(t *testing.T) {
	for _, locked := range []bool{true, false} {
		svc := NewService(newItemServiceTestRepo(), zap.NewNop())
		svc.SetPetService(&creBookPetService{})
		h := &creBookEffectHandler{itemService: svc}
		result, err := h.Apply(context.Background(), &UseContext{}, &domainchar.Character{ID: 1}, &domainitem.Item{ID: 1, IsBound: locked}, &models.ItemTemplateTemplate{Type: 506, I1: 19})
		if err != nil {
			t.Fatal(err)
		}
		if len(result.Pets) != 1 || result.Pets[0].IsBound() != locked {
			t.Fatalf("locked book %v gave %+v", locked, result.Pets)
		}
	}
}
