// Whatever gives a pet, book or bag, tells the pet service whether the used item was locked.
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

type lockSeenPetService struct {
	petFuncTestPetService
	seen []bool
}

func (s *lockSeenPetService) ContractPets(ctx context.Context, _ int64, _ []int) ([]*domainpet.Pet, error) {
	s.seen = append(s.seen, domainpet.SourceLocked(ctx))
	return []*domainpet.Pet{{ID: 1}}, nil
}

type petGivingHandler struct{ awardEffectHandler }

func (h *petGivingHandler) CanHandle(*models.ItemTemplateTemplate) bool { return true }

func (h *petGivingHandler) Apply(ctx context.Context, _ *UseContext, char *domainchar.Character, _ *domainitem.Item, _ *models.ItemTemplateTemplate) (*ItemEffectResult, error) {
	_, err := h.grantPetAward(ctx, char.ID, 19, 1, 0)
	return NewEffectResult(), err
}

func TestUsedItemPassesItsLockToTheNewPet(t *testing.T) {
	for _, locked := range []bool{true, false} {
		svc := NewService(newItemServiceTestRepo(), zap.NewNop())
		pets := &lockSeenPetService{}
		svc.SetPetService(pets)
		svc.typeHandlers = map[int]ItemEffectHandler{
			506: &creBookEffectHandler{itemService: svc},
			508: &petGivingHandler{awardEffectHandler{itemService: svc}},
		}
		for _, itemType := range []float64{506, 508} {
			it := &domainitem.Item{ID: 1, IsBound: locked}
			if _, err := svc.applyItemEffect(context.Background(), &UseContext{}, &domainchar.Character{ID: 1}, it, &models.ItemTemplateTemplate{ID: 5, Type: itemType, I1: 19}); err != nil {
				t.Fatal(err)
			}
		}
		if len(pets.seen) != 2 || pets.seen[0] != locked || pets.seen[1] != locked {
			t.Fatalf("locked %v, pet service saw %v", locked, pets.seen)
		}
	}
}
