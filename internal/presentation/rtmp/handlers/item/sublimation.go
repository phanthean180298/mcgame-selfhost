// Sublimation tabs of the equipment panel, for character and pet equipment.
// The dust is taken before the try. Missing element dust can be bought for gold after the player agrees;
// the price of the sublimation dust is unknown, so that one is never bought automatically.
package item

import (
	appitem "mcgame-server/internal/application/item"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

const (
	sublimeNoDust  = "Không đủ Bụi Vô Hạn"
	restrainNoDust = "Không đủ Bụi Ma Pháp"
	sublimeFailed  = "Thăng hoa thất bại, tỉ lệ thành công lần sau được tăng thêm."
)

func (h *Handler) registerSublimation(dispatcher *rtmp.RPCDispatcher) {
	for name, pet := range map[string]bool{"sublimeEquip": false, "sublimePetEquip": true} {
		dispatcher.Register(name, h.sublimeCall(pet))
	}
	for name, pet := range map[string]bool{"restrainEquip": false, "restrainPetEquip": true} {
		dispatcher.Register(name, h.restrainCall(pet))
	}
	for name, pet := range map[string]bool{"onValidateRestrain": false, "onValidateRestrainPet": true} {
		dispatcher.Register(name, h.restrainForGold(pet))
	}
}

func isWorkPlace(it *domainitem.Item, pet bool) bool {
	return isGearPlace(it) || (pet && it.SlotType == domainitem.SlotTypePetEquipped)
}

func (h *Handler) sublimeTarget(ctx *rtmp.RPCContext, characterID, itemID int64, pet bool) *domainitem.Item {
	it, err := h.itemService.GetItemByID(ctx.Context, characterID, itemID)
	if err != nil || it == nil || !isWorkPlace(it, pet) || !h.itemService.CanSublime(it, pet) {
		return nil
	}
	return it
}

func (h *Handler) saveSublimation(ctx *rtmp.RPCContext, characterID int64, changed *domainitem.Item, left int) interface{} {
	saved, err := h.itemService.SaveSublimation(ctx.Context, characterID, changed)
	if err != nil {
		h.logger.Error("sublimation not saved", zap.Int64("character_id", characterID), zap.Int64("item_id", changed.ID), zap.Error(err))
		return nil
	}
	_ = ctx.Connection.SendCallback("onAddCharactorSlot", h.itemDTO(saved))
	h.refreshWearer(ctx, characterID, saved)
	return map[string]interface{}{"itemId": float64(saved.ID), "flagStr": appitem.SublimationOf(saved).Flag(), "num": left}
}

func (h *Handler) sublimeCall(pet bool) func(*rtmp.RPCContext, []interface{}) (interface{}, error) {
	return func(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
		characterID, ids, err := wingCaller(ctx, args, 1)
		if err != nil {
			return nil, err
		}
		it := h.sublimeTarget(ctx, characterID, ids[0], pet)
		if it == nil {
			return nil, nil
		}
		count, rate, ok := h.itemService.SublimeCost(it)
		if !ok {
			return nil, nil
		}
		left, ok := h.spend(ctx, characterID, optionalID(args, 1), appitem.SublimeItemID, count, 0)
		if !ok {
			_ = ctx.Connection.SendCallback("onSystemMidMsgOrNote", sublimeNoDust)
			return nil, nil
		}
		changed, success := appitem.TrySublime(it, rate)
		if !success {
			_ = ctx.Connection.SendCallback("onSystemMidMsgOrNote", sublimeFailed)
		}
		return h.saveSublimation(ctx, characterID, changed, left.StackCount), nil
	}
}

func (h *Handler) restrainCall(pet bool) func(*rtmp.RPCContext, []interface{}) (interface{}, error) {
	return func(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
		characterID, ids, err := wingCaller(ctx, args, 1)
		if err != nil {
			return nil, err
		}
		it := h.sublimeTarget(ctx, characterID, ids[0], pet)
		if it == nil {
			return nil, nil
		}
		element := int(optionalID(args, 2))
		changed, ok := appitem.ChangeSublimeElement(it, element)
		if !ok {
			return nil, nil
		}
		if left, paid := h.spend(ctx, characterID, optionalID(args, 1), appitem.RestrainItemID, 1, 0); paid {
			return h.saveSublimation(ctx, characterID, changed, left.StackCount), nil
		}
		if auto, _ := lastArg(args, 3).(bool); !auto {
			_ = ctx.Connection.SendCallback("onSystemMidMsgOrNote", restrainNoDust)
			return nil, nil
		}
		ask := "validateRestrain"
		if pet {
			ask = "validateRestrainPet"
		}
		_ = ctx.Connection.SendCallback(ask, float64(it.ID), element)
		return nil, nil
	}
}

func (h *Handler) restrainForGold(pet bool) func(*rtmp.RPCContext, []interface{}) (interface{}, error) {
	return func(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
		characterID, ids, err := wingCaller(ctx, args, 2)
		if err != nil {
			return nil, err
		}
		it := h.sublimeTarget(ctx, characterID, ids[0], pet)
		if it == nil {
			return nil, nil
		}
		changed, ok := appitem.ChangeSublimeElement(it, int(ids[1]))
		if !ok {
			return nil, nil
		}
		char, err := h.charService.GetByID(ctx.Context, characterID)
		if err != nil || !charHasGold(char, appitem.RestrainGold) {
			_ = ctx.Connection.SendCallback("onSystemMidMsgOrNote", "Không đủ vàng.")
			return nil, nil
		}
		charDeductGold(char, appitem.RestrainGold)
		if err := h.charService.Update(ctx.Context, char); err != nil {
			return nil, err
		}
		_ = ctx.Connection.SendCallback("onUPP", charGoldUpdatePayload(char))
		return h.saveSublimation(ctx, characterID, changed, 0), nil
	}
}

func lastArg(args []interface{}, index int) interface{} {
	if index >= len(args) {
		return nil
	}
	return args[index]
}

func optionalID(args []interface{}, index int) int64 {
	value, ok := parseFlexibleInt64(lastArg(args, index))
	if !ok {
		return 0
	}
	return value
}
