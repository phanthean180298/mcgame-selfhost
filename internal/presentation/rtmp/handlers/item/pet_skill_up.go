// petUpSkill: spend skill-up items of the pet's quality to raise one of its skills by a level.
package item

import (
	"strconv"

	"mcgame-server/internal/infrastructure/rtmp"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

func (h *Handler) PetUpSkill(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 2 || h.petService == nil {
		return nil, pkgerrors.ErrInvalidArgs
	}
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}
	petID, okPet := parseFlexibleInt64(args[0])
	slot, okSlot := parseFlexibleInt64(args[1])
	if !okPet || !okSlot {
		return nil, pkgerrors.ErrInvalidArgs
	}
	plan, err := h.petService.PlanPetSkillUpgrade(ctx.Context, characterID, petID, int(slot))
	if err != nil {
		return rtmp.ErrorToResponse(err), nil
	}
	changes, err := h.itemService.ConsumeCarriedItemsByTemplateID(ctx.Context, characterID, plan.ItemID, plan.Count)
	if err != nil {
		_ = ctx.Connection.SendCallback("onMidNote", "Không đủ vật phẩm nâng kỹ năng.")
		return nil, nil
	}
	for _, change := range changes {
		if change.Deleted {
			_ = ctx.Connection.SendCallback("onDelCharactorSlot", float64(change.Item.ID), float64(change.Item.CalculateSID()))
			continue
		}
		_ = ctx.Connection.SendCallback("onUpChaSlotStackNum", float64(change.Item.ID), float64(change.Item.StackCount), float64(change.Item.CalculateSID()))
	}
	if err := h.petService.ApplyPetSkillUpgrade(ctx.Context, int(slot), plan); err != nil {
		h.logger.Error("Failed to save an upgraded pet skill", zap.Int64("character_id", characterID), zap.Int64("pet_id", petID), zap.Error(err))
		return nil, err
	}
	_ = ctx.Connection.SendCallback("onUpdatePet", float64(petID), plan.SlotKey, float64(plan.Pet.ShownSkill(int(slot))))
	rtmputils.SendPetProperty(ctx, plan.Pet)
	return true, nil
}
