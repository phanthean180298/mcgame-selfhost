// Open-sourced by BaoLT

// Repairs everything one pet is wearing. Each piece is paid for on its own, so the repair stops at the
// first piece the player cannot afford and the ones before it stay repaired.
package item

import (
	"strconv"

	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

func (h *Handler) RepairPetEquipAll(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}
	if len(args) < 1 || h.petService == nil {
		return nil, pkgerrors.ErrInvalidArgs
	}
	petID, ok := args[0].(float64)
	if !ok {
		return nil, pkgerrors.ErrInvalidArgs
	}
	pet, err := h.petService.GetPetDetail(ctx.Context, characterID, int64(petID))
	if err != nil || pet == nil || pet.CharacterID != characterID {
		return nil, pkgerrors.ErrInvalidArgs
	}
	var cost, money int64
	repaired := false
	var stopped error
	for slot := 1; slot <= domainpet.TotalPetEquipmentSlots; slot++ {
		itemID := pet.EquipmentItemID(slot)
		if itemID <= 0 {
			continue
		}
		result, err := h.itemService.RepairItem(ctx.Context, characterID, itemID)
		if err != nil {
			stopped = err
			break
		}
		cost, money, repaired = cost+result.Cost, result.NewMoney, true
	}
	if repaired {
		_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"money": money})
	}
	if stopped != nil {
		h.logger.Warn("pet equipment repair stopped", zap.Int64("character_id", characterID), zap.Int64("pet_id", pet.ID), zap.Error(stopped))
		return rtmp.ErrorToResponse(stopped), nil
	}
	return map[string]interface{}{"success": true, "totalCost": cost, "money": money}, nil
}
