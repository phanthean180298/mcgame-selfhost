// Two shortcuts: the PM panel's free gem swap, and "buy with gold and use at once" from the minimap menus.
// A swap turns one whole stack of a purple or orange gem into the same number of another gem of that quality,
// bound; it is open from PM level 3, as in the PM rights table. The shortcut purchase goes through the ordinary
// shop call, and the item is only used when the purchase really put one more in the bag.
package item

import (
	"slices"
	"time"

	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	gemSwapPMLevel = 3
	templateTable  = 29
	noteGemSwapPM  = "Cần cấp PM 3 trở lên để đổi bảo thạch"
)

var gemSwapGroups = [...][]int{{55, 56, 57, 58, 59}, {60, 61, 62, 63, 64}}

func gemSwapAllowed(from, to int) bool {
	if from == to {
		return false
	}
	for _, group := range gemSwapGroups {
		if slices.Contains(group, from) {
			return slices.Contains(group, to)
		}
	}
	return false
}

func (h *Handler) SetShopBuyer(buy rtmp.HandlerFunc) {
	h.buyShopSlot = buy
}

func (h *Handler) registerShortcuts(dispatcher *rtmp.RPCDispatcher) {
	dispatcher.Register("pmJewelExchage", locked(&h.growthMu, h.swapGem))
	dispatcher.Register("useItemGoldByShopId", locked(&h.growthMu, h.buyAndUse))
}

func (h *Handler) swapGem(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, ids, err := wingCaller(ctx, args, 2)
	if err != nil {
		return nil, err
	}
	refused := map[string]interface{}{"flag": false}
	char, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil {
		return nil, err
	}
	if char.CurrentPMLevel(time.Now()) < gemSwapPMLevel {
		_ = ctx.Connection.SendCallback("onMidNote", noteGemSwapPM)
		return refused, nil
	}
	inTemp, _ := lastArg(args, 2).(bool)
	var gem *domainitem.Item
	if inTemp {
		gem, err = h.itemService.GetItemInSlot(ctx.Context, characterID, domainitem.SlotTypeTempBag, int(ids[0]))
	} else {
		gem, err = h.itemService.GetItemByID(ctx.Context, characterID, ids[0])
	}
	target := h.gameData.GetItem(int(ids[1]))
	if err != nil || gem == nil || target == nil || gem.StackCount < 1 || !gemSwapAllowed(gem.TemplateID, int(ids[1])) {
		return refused, nil
	}
	if gem.SlotType != domainitem.SlotTypeBag && gem.SlotType != domainitem.SlotTypeTempBag {
		return refused, nil
	}
	count, sid := gem.StackCount, gem.CalculateSID()
	if _, err := h.itemService.DropItem(ctx.Context, characterID, gem.ID); err != nil {
		return refused, nil
	}
	made, err := h.itemService.AddItemWithBind(ctx.Context, characterID, int(ids[1]), gem.ItemType, count, true)
	if err != nil {
		if _, backErr := h.itemService.AddItemWithBind(ctx.Context, characterID, gem.TemplateID, gem.ItemType, count, gem.IsBound); backErr != nil {
			return nil, backErr
		}
		return nil, err
	}
	_ = ctx.Connection.SendCallback("onDelCharactorSlot", float64(gem.ID), float64(sid))
	_ = ctx.Connection.SendCallback("onAddCharactorSlot", h.itemDTO(made))
	if inTemp {
		if err := h.sendTempBags(ctx, characterID); err != nil {
			return nil, err
		}
	}
	return map[string]interface{}{"flag": true, "finalNum": count, "finalNme": target.Name}, nil
}

func (h *Handler) buyAndUse(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, _, err := wingCaller(ctx, args, 0)
	if err != nil {
		return nil, err
	}
	request, isObject := lastArg(args, 0).(map[string]interface{})
	if !isObject || h.buyShopSlot == nil {
		return nil, pkgerrors.ErrInvalidArgs
	}
	templateID, okItem := parseFlexibleInt64(request["tid"])
	shopSlotID, okSlot := parseFlexibleInt64(request["sid"])
	if !okItem || !okSlot || templateID <= 0 || shopSlotID <= 0 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	slot := h.gameData.GetShopSlot(int(shopSlotID))
	if slot == nil || int64(slot.ItemID) != templateID || int(slot.Type) != templateTable {
		return nil, pkgerrors.ErrInvalidArgs
	}
	before, err := h.itemService.CountCarriedItemsByTemplateID(ctx.Context, characterID, int(templateID))
	if err != nil {
		return nil, err
	}
	if _, err := h.buyShopSlot(ctx, []interface{}{float64(shopSlotID), float64(1)}); err != nil {
		return nil, err
	}
	after, err := h.itemService.CountCarriedItemsByTemplateID(ctx.Context, characterID, int(templateID))
	if err != nil || after <= before {
		return nil, err
	}
	items, err := h.itemService.GetAllItems(ctx.Context, characterID)
	if err != nil {
		return nil, err
	}
	for _, owned := range items {
		if owned.TemplateID == int(templateID) && owned.SlotType == domainitem.SlotTypeBag {
			return h.UseItem(ctx, []interface{}{float64(0), float64(0), float64(owned.ID)})
		}
	}
	return nil, nil
}
