// Open-sourced by BaoLT

// Pet Talent RPC action implementations.
package pettalent

import (
	"mcgame-server/internal/infrastructure/rtmp"
	"mcgame-server/internal/presentation/rtmp/utils"

	"go.uber.org/zap"
)

func (h *Handler) InitPanelData(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	charID, ok := charIDFromCtx(ctx)
	if !ok {
		return emptyPanel(), nil
	}
	data, err := h.service.InitPanelData(ctx.Context, charID)
	if err != nil {
		h.logger.Error("initTalentPanelData failed", zap.Int64("char_id", charID), zap.Error(err))
		return emptyPanel(), nil
	}
	return data, nil
}

func (h *Handler) UpTalentSlotLv(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	charID, ok := charIDFromCtx(ctx)
	if !ok {
		return nil, nil
	}
	sid, ok1 := intArg(args, 0)
	if !ok1 {
		return nil, nil
	}
	useGold := boolArg(args, 1)
	data, err := h.service.UpTalentSlotLv(ctx.Context, charID, sid, useGold)
	if err != nil {
		return h.refuse(ctx, "upTalentSlotLv", charID, err)
	}
	h.pushWallet(ctx, charID)
	utils.RefreshBattlePet(ctx, h.pets, charID)
	return data, nil
}

func (h *Handler) ArrangeBag(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	charID, ok := charIDFromCtx(ctx)
	if !ok {
		return map[string]interface{}{}, nil
	}
	data, err := h.service.ArrangeBag(ctx.Context, charID)
	if err != nil {
		return h.refuse(ctx, "arrangeTalentBag", charID, err)
	}
	return data, nil
}

func (h *Handler) ResetTalentSlot(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	charID, ok := charIDFromCtx(ctx)
	if !ok {
		return nil, nil
	}
	giids, ok1 := stringArg(args, 0)
	csids, ok2 := stringArg(args, 1)
	if !ok1 || !ok2 {
		return nil, nil
	}
	data, err := h.service.ResetTalentSlot(ctx.Context, charID, giids, csids)
	if err != nil {
		return h.refuse(ctx, "resetTalentSlot", charID, err)
	}
	return data, nil
}

func (h *Handler) BreakTalentStone(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	charID, ok := charIDFromCtx(ctx)
	if !ok {
		return nil, nil
	}
	csid, ok1 := intArg(args, 0)
	giid, ok2 := intArg(args, 1)
	count, ok3 := intArg(args, 2)
	if !ok1 || !ok2 || !ok3 {
		return nil, nil
	}
	data, err := h.service.BreakTalentStone(ctx.Context, charID, csid, giid, count)
	if err != nil {
		return h.refuse(ctx, "breakTalentStone", charID, err)
	}
	h.pushWallet(ctx, charID)
	return data, nil
}

func (h *Handler) FillTalentStone(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	charID, ok := charIDFromCtx(ctx)
	if !ok {
		return nil, nil
	}
	fromBagSid, ok1 := intArg(args, 0)
	toSlotSid, ok2 := intArg(args, 1)
	giid, ok3 := intArg(args, 2)
	if !ok1 || !ok2 || !ok3 {
		return nil, nil
	}
	data, err := h.service.FillTalentStone(ctx.Context, charID, fromBagSid, toSlotSid, giid)
	if err != nil {
		return h.refuse(ctx, "fillTalentStone", charID, err)
	}
	h.push(ctx, "onFillOrTakeTalentStone", data)
	utils.RefreshBattlePet(ctx, h.pets, charID)
	return nil, nil
}

func (h *Handler) TakeOffTalentStone(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	charID, ok := charIDFromCtx(ctx)
	if !ok {
		return nil, nil
	}
	fromSlotSid, ok1 := intArg(args, 0)
	toBagSid, ok2 := intArg(args, 1)
	giid, ok3 := intArg(args, 2)
	if !ok1 || !ok2 || !ok3 {
		return nil, nil
	}
	data, err := h.service.TakeOffTalentStone(ctx.Context, charID, fromSlotSid, toBagSid, giid)
	if err != nil {
		return h.refuse(ctx, "takeOffTalentStone", charID, err)
	}
	h.push(ctx, "onFillOrTakeTalentStone", data)
	utils.RefreshBattlePet(ctx, h.pets, charID)
	return nil, nil
}

func (h *Handler) MoveStoneBagToBag(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	charID, ok := charIDFromCtx(ctx)
	if !ok {
		return nil, nil
	}
	fromSid, ok1 := intArg(args, 0)
	toSid, ok2 := intArg(args, 1)
	if !ok1 || !ok2 {
		return nil, nil
	}
	data, err := h.service.MoveStoneBagToBag(ctx.Context, charID, fromSid, toSid)
	if err != nil {
		return h.refuse(ctx, "moveStoneBagToBag", charID, err)
	}
	h.push(ctx, "onMoveStoneBagToBag", data)
	return nil, nil
}

func (h *Handler) UpTalentStone(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	charID, ok := charIDFromCtx(ctx)
	if !ok {
		return nil, nil
	}
	csids, ok1 := stringArg(args, 0)
	giids, ok2 := stringArg(args, 1)
	if !ok1 || !ok2 {
		return nil, nil
	}
	useDirectionItem := boolArg(args, 2)
	data, err := h.service.UpTalentStone(ctx.Context, charID, csids, giids, useDirectionItem)
	if err != nil {
		return h.refuse(ctx, "upTalentStone", charID, err)
	}
	return data, nil
}
