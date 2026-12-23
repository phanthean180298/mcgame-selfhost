// Open-sourced by BaoLT

// Sends a pet's recalculated stats after its gems change.
package soul

import (
	"context"

	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/infrastructure/rtmp"
)

type PetDetailProvider interface {
	GetPetDetail(ctx context.Context, charID int64, petID int64) (*domainpet.Pet, error)
}

func (h *Handler) SetPetDetails(pets PetDetailProvider) {
	h.pets = pets
}

func (h *Handler) refreshPet(ctx *rtmp.RPCContext, charID, petID int64) {
	if h.pets == nil || petID <= 0 {
		return
	}
	pet, err := h.pets.GetPetDetail(ctx.Context, charID, petID)
	if err != nil || pet == nil {
		return
	}
	data, _ := pet.ToDTO()["data"].(map[string]interface{})
	if data == nil {
		return
	}
	_ = h.sendCallback(ctx.Connection, "onRefreshPetProp", map[string]any{"id": pet.ID, "s": data["property"]})
}
