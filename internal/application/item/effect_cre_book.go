// Open-sourced by BaoLT

// Books that give a pet. A locked book gives a locked pet.

package item

import (
	"context"
	"fmt"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

type lockedPetContractService interface {
	ContractLockedPets(ctx context.Context, charID int64, templateIDs []int) ([]*domainpet.Pet, error)
}

type creBookEffectHandler struct {
	itemService *Service
}

func (h *creBookEffectHandler) CanHandle(tpl *models.ItemTemplateTemplate) bool {
	return int(tpl.Type) == 506
}

func (h *creBookEffectHandler) Apply(ctx context.Context, uctx *UseContext, char *character.Character, it *domainitem.Item, tpl *models.ItemTemplateTemplate) (*ItemEffectResult, error) {
	creatureID := int(tpl.I1)
	if creatureID <= 0 {
		return nil, pkgerrors.ErrCannotUseItem
	}

	result := NewEffectResult()

	if h.itemService != nil && h.itemService.petService != nil {
		contract := h.itemService.petService.ContractPets
		if it.IsBound {
			locked, ok := h.itemService.petService.(lockedPetContractService)
			if !ok {
				return nil, pkgerrors.ErrSystemError
			}
			contract = locked.ContractLockedPets
		}
		pets, err := contract(ctx, char.ID, []int{creatureID})
		if err != nil {
			return nil, err
		}
		result.Pets = append(result.Pets, pets...)
		result.Message = fmt.Sprintf("Đã triệu hồi pet từ %s.", tpl.Name)
	}

	return result, nil
}
