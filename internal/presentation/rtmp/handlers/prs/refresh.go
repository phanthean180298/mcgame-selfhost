// Open-sourced by BaoLT

// What the player sees after a real-soul change: the reason for a refusal, the new
// balances, and the new stats of the battle pet, which is the one real souls help.
package prs

import (
	"context"

	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

type PetProvider interface {
	GetPetList(ctx context.Context, charID int64) ([]*domainpet.Pet, error)
}

func (h *Handler) SetPetProvider(pets PetProvider) {
	h.pets = pets
}

func (h *Handler) refuse(ctx *rtmp.RPCContext, method string, charID int64, err error) (interface{}, error) {
	h.logger.Warn(method+" refused", zap.Int64("char_id", charID), zap.Error(err))
	h.push(ctx, "onSystemMidMsgOrNote", err.Error())
	return nil, nil
}

func (h *Handler) pushBalances(ctx *rtmp.RPCContext, charID int64) {
	balances, err := h.service.Balances(ctx.Context, charID)
	if err != nil {
		h.logger.Warn("prs balances not sent", zap.Int64("char_id", charID), zap.Error(err))
		return
	}
	h.push(ctx, "onUPP", balances)
}

func (h *Handler) refreshPet(ctx *rtmp.RPCContext, charID int64) {
	if h.pets == nil {
		return
	}
	pets, err := h.pets.GetPetList(ctx.Context, charID)
	if err != nil {
		h.logger.Warn("prs pet stats not sent", zap.Int64("char_id", charID), zap.Error(err))
		return
	}
	for _, pet := range pets {
		if pet.ClientState() != int(domainpet.PetStateBattle) {
			continue
		}
		if data, ok := pet.ToDTO()["data"].(map[string]interface{}); ok {
			h.push(ctx, "onRefreshPetProp", map[string]interface{}{"id": pet.ID, "s": data["property"]})
		}
	}
}
