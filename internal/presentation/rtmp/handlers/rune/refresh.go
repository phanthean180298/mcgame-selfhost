// Open-sourced by BaoLT

// What the player sees after a rune change: the reason for a refusal, the rune exp
// left, and the new stats of the character and of the battle pet.
package rune

import (
	"context"

	domainchar "mcgame-server/internal/domain/character"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/infrastructure/rtmp"
	"mcgame-server/internal/presentation/rtmp/utils"

	"go.uber.org/zap"
)

type CharacterProvider interface {
	GetCharacter(ctx context.Context, charID int64) (*domainchar.Character, error)
}

type PetProvider interface {
	GetPetList(ctx context.Context, charID int64) ([]*domainpet.Pet, error)
}

func (h *Handler) SetStatSources(stats utils.StatRefreshService, characters CharacterProvider, pets PetProvider) {
	h.stats, h.characters, h.pets = stats, characters, pets
}

func (h *Handler) refuse(ctx *rtmp.RPCContext, method string, charID int64, err error) (interface{}, error) {
	h.logger.Warn(method+" refused", zap.Int64("character_id", charID), zap.Error(err))
	if ctx.Connection != nil {
		_ = ctx.Connection.SendCallback("onSystemMidMsgOrNote", err.Error())
	}
	return nil, nil
}

func (h *Handler) pushExp(ctx *rtmp.RPCContext, charID int64) {
	if ctx.Connection == nil {
		return
	}
	if exp, err := h.service.Exp(ctx.Context, charID); err == nil {
		_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"runeExp": exp})
	}
}

func (h *Handler) refreshStats(ctx *rtmp.RPCContext, charID int64) {
	if ctx.Connection == nil || h.stats == nil || h.characters == nil || h.pets == nil {
		return
	}
	char, err := h.characters.GetCharacter(ctx.Context, charID)
	if err != nil {
		h.logger.Warn("stats not refreshed after a rune change", zap.Int64("character_id", charID), zap.Error(err))
		return
	}
	utils.SendInitViewProp(ctx, h.stats, char)
	pets, err := h.pets.GetPetList(ctx.Context, charID)
	if err != nil {
		h.logger.Warn("pet stats not refreshed after a rune change", zap.Int64("character_id", charID), zap.Error(err))
		return
	}
	for _, pet := range pets {
		if pet.ClientState() != int(domainpet.PetStateBattle) {
			continue
		}
		if data, ok := pet.ToDTO()["data"].(map[string]interface{}); ok {
			_ = ctx.Connection.SendCallback("onRefreshPetProp", map[string]interface{}{"id": pet.ID, "s": data["property"]})
		}
	}
}
