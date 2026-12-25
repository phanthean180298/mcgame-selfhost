// Next equipment level (changeLevel): the item turns into the next one of its line and keeps its id and place.
// It must be bound and purple or better; the rules for the material level are in the item service.
package item

import (
	"math/rand"
	"strconv"

	appitem "mcgame-server/internal/application/item"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const changeLevelMoneyMultiplier int64 = 10

func (h *Handler) ChangeLevel(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}
	gearID, refs, ok := parseGearRequest(args[0])
	if !ok {
		return nil, pkgerrors.ErrInvalidArgs
	}
	fail := map[string]interface{}{"f": false}
	gear, tpl := h.carriedGear(ctx, characterID, gearID)
	if gear == nil || !gear.IsBound {
		return fail, nil
	}
	next := h.itemService.GetEquipmentTemplate(int(tpl.NextEquTid))
	if tpl.NextEquTid <= 0 || next == nil {
		return fail, nil
	}
	materials, level, ok := h.gearMaterials(ctx, characterID, next, refs)
	if !ok {
		return fail, nil
	}
	quality, starLoss, ok := appitem.RefineQuality(appitem.RefineNextLevel, level, gearQuality(gear), craftEquipmentLevel(next), rand.Intn)
	if !ok {
		return fail, nil
	}
	changed := h.itemService.RollRefined(gear, int(next.ID), quality, starLoss)
	if changed == nil {
		return fail, nil
	}
	if err := h.itemService.CanStayWorn(ctx.Context, characterID, changed); err != nil {
		_ = ctx.Connection.SendCallback("onMidNote", "Bạn chưa mặc được trang bị cấp sau, hãy tháo ra trước khi thăng cấp.")
		return fail, nil
	}
	cost := int64(next.ReqLevel) * int64(next.ReqLevel) * changeLevelMoneyMultiplier
	if !h.payForGear(ctx, characterID, cost, materials) {
		return fail, nil
	}
	saved, ok := h.storeGear(ctx, characterID, changed)
	if !ok {
		return fail, nil
	}
	if saved.IsEquipped() {
		if char, err := h.charService.GetByID(ctx.Context, characterID); err == nil && char != nil {
			h.sendEquipAppearanceCallbacks(ctx, char, saved)
		}
	}
	h.announceGear(ctx, characterID, saved)
	h.logger.Info("ChangeLevel: equipment upgraded", zap.Int64("character_id", characterID), zap.Int64("equipment_id", saved.ID),
		zap.Int("old_template", int(tpl.ID)), zap.Int("new_template", saved.TemplateID), zap.Int("material_level", level), zap.Int("quality", quality), zap.Int64("cost", cost))
	return map[string]interface{}{
		"f": true, "e": float64(saved.ID), "i": float64(saved.ID), "n": h.itemDTO(saved), "sid": float64(saved.CalculateSID()),
	}, nil
}
