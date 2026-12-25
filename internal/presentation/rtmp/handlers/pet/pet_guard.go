// Open-sourced by BaoLT

package pet

import (
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

func (h *Handler) GetPetGuardData(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}

	payload, err := h.petService.GetPetGuardData(ctx.Context, characterID)
	if err != nil {
		return rtmp.ErrorToResponse(err), nil
	}

	if err := ctx.Connection.SendCallback("onUpdatePetGuardData", payload); err != nil {
		h.logger.Warn("Failed to send onUpdatePetGuardData callback", zap.Error(err))
	}

	return payload, nil
}

func (h *Handler) PutDownPet(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if err := requireArgs(args, 1); err != nil {
		return nil, err
	}

	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	sid, err := parseIntArg(args[0])
	if err != nil {
		return nil, err
	}

	before := h.petService.StandingPets(ctx.Context, characterID)
	payload, err := h.petService.PutDownPet(ctx.Context, characterID, sid)
	if err != nil {
		return rtmp.ErrorToResponse(err), nil
	}

	if err := ctx.Connection.SendCallback("onUpdatePetGuardData", payload); err != nil {
		h.logger.Warn("Failed to send onUpdatePetGuardData callback", zap.Error(err))
	}
	h.refreshStanding(ctx, characterID, before)

	return payload, nil
}

func (h *Handler) UpGuardSid(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if err := requireArgs(args, 2); err != nil {
		return nil, err
	}

	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	sid, err := parseIntArg(args[0])
	if err != nil {
		return nil, err
	}
	costType, err := parseIntArg(args[1])
	if err != nil {
		return nil, err
	}

	result, err := h.petService.UpgradePetGuardSid(ctx.Context, characterID, sid, costType)
	if err != nil {
		return rtmp.ErrorToResponse(err), nil
	}

	if err := ctx.Connection.SendCallback("onUpdatePetGuardData", result.Payload); err != nil {
		h.logger.Warn("Failed to send onUpdatePetGuardData callback", zap.Error(err))
	}
	if err := ctx.Connection.SendCallback("onAddMoney", float64(characterID), result.Currency, float64(-result.Spent), float64(result.Balance)); err != nil {
		h.logger.Warn("Failed to send onAddMoney callback after pet guard upgrade", zap.Error(err))
	}

	h.refreshStanding(ctx, characterID, nil)

	return result.Payload, nil
}

func (h *Handler) MovePetToPetGuardSid(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if err := requireArgs(args, 2); err != nil {
		return nil, err
	}

	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	petID, err := parseInt64Arg(args[0])
	if err != nil {
		return nil, err
	}
	sid, err := parseIntArg(args[1])
	if err != nil {
		return nil, err
	}

	before := h.petService.StandingPets(ctx.Context, characterID)
	payload, err := h.petService.MovePetToPetGuardSid(ctx.Context, characterID, petID, sid)
	if err != nil {
		return rtmp.ErrorToResponse(err), nil
	}

	if err := ctx.Connection.SendCallback("onUpdatePetGuardData", payload); err != nil {
		h.logger.Warn("Failed to send onUpdatePetGuardData callback", zap.Error(err))
	}
	h.refreshStanding(ctx, characterID, before)

	return payload, nil
}

func (h *Handler) refreshStanding(ctx *rtmp.RPCContext, characterID int64, before map[int64]bool) {
	pets, err := h.petService.GetPetList(ctx.Context, characterID)
	if err != nil {
		h.logger.Warn("Pet stats not refreshed after a guard change", zap.Int64("character_id", characterID), zap.Error(err))
		return
	}
	now := h.petService.StandingPets(ctx.Context, characterID)
	for _, p := range pets {
		if p != nil && (now[p.ID] || before[p.ID]) {
			sendPetPropRefresh(ctx, p)
		}
	}
}
