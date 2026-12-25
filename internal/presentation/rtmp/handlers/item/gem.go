// Open-sourced by BaoLT

// Gems of equipment: read, set and remove. A bound gem binds the gear. Removing one costs a fifth of its price in gold.
package item

import (
	"strconv"

	appitem "mcgame-server/internal/application/item"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const jewelItemType = 503
const jewelRemovalCostRate = 0.2

func (h *Handler) GetJewelData(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}

	equSlotID, ok := parseFlexibleInt64(args[0])
	if !ok {
		return nil, pkgerrors.ErrInvalidArgs
	}

	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}

	it, err := h.itemService.GetItemByID(ctx.Context, characterID, equSlotID)
	if err != nil || it == nil || !it.IsEquipment() {
		return map[string]interface{}{"holeNum": 0}, nil
	}

	return appitem.BuildJewelDataResponse(it.Properties), nil
}

func (h *Handler) JewelSet(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 2 {
		return 0, pkgerrors.ErrInvalidArgs
	}

	equSlotID, ok := parseFlexibleInt64(args[0])
	if !ok {
		return 0, pkgerrors.ErrInvalidArgs
	}

	jewelMap, ok := args[1].(map[string]interface{})
	if !ok {
		return 0, pkgerrors.ErrInvalidArgs
	}

	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return 0, pkgerrors.ErrUnauthorized
	}

	equipItem, err := h.itemService.GetItemByID(ctx.Context, characterID, equSlotID)
	if err != nil || equipItem == nil || !equipItem.IsEquipment() || h.itemService.IsWing(equipItem) {
		return 0, nil
	}

	changed, count := copyWing(equipItem), 0
	for slot := 1; slot <= appitem.MaxHoles; slot++ {
		entry, ok := jewelMap[strconv.Itoa(slot)].(map[string]interface{})
		if !ok || appitem.GetHoleGemTemplateID(changed.Properties, slot) != 0 {
			continue
		}
		idx, ok := parseFlexibleInt64(entry["idx"])
		if !ok {
			continue
		}
		temp, _ := parseFlexibleBool(entry["tempBagFlag"])
		gem := h.featherItem(ctx, characterID, craftMaterialRef{idx: idx, tempBagFlag: temp})
		if gem == nil {
			continue
		}
		if tpl := h.gameData.GetItem(gem.TemplateID); tpl == nil || int(tpl.Type) != jewelItemType {
			continue
		}
		templateID, bound := gem.TemplateID, gem.IsBound
		if _, ok := h.takeStack(ctx, characterID, gem, 1); !ok {
			continue
		}
		changed.Properties["t"+strconv.Itoa(slot)] = templateID
		changed.IsBound = changed.IsBound || bound
		count++
	}
	if count == 0 {
		return 0, nil
	}
	if _, ok := h.storeGear(ctx, characterID, changed); !ok {
		return 0, nil
	}
	return count, nil
}

func (h *Handler) JewelDel(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 2 {
		return false, pkgerrors.ErrInvalidArgs
	}

	equSlotID, ok := parseFlexibleInt64(args[0])
	if !ok {
		return false, pkgerrors.ErrInvalidArgs
	}

	slotIndex, ok := parseFlexibleInt64(args[1])
	if !ok || slotIndex < 1 || slotIndex > int64(appitem.MaxHoles) {
		return false, pkgerrors.ErrInvalidArgs
	}

	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return false, pkgerrors.ErrUnauthorized
	}

	equipItem, err := h.itemService.GetItemByID(ctx.Context, characterID, equSlotID)
	if err != nil || equipItem == nil || !equipItem.IsEquipment() || h.itemService.IsWing(equipItem) {
		return false, nil
	}

	gemTemplateID := appitem.GetHoleGemTemplateID(equipItem.Properties, int(slotIndex))
	if gemTemplateID <= 0 {
		return false, nil
	}

	gemTpl := h.gameData.GetItem(gemTemplateID)
	if gemTpl == nil {
		return false, nil
	}

	if !h.bagHasRoom(ctx, characterID) {
		return false, nil
	}
	if cost := int64(float64(gemTpl.Gold) * jewelRemovalCostRate); cost > 0 && !h.payGold(ctx, characterID, cost) {
		return false, nil
	}
	changed := copyWing(equipItem)
	changed.Properties["t"+strconv.FormatInt(slotIndex, 10)] = 0
	if _, ok := h.storeGear(ctx, characterID, changed); !ok {
		return false, nil
	}
	given := h.giveFeather(ctx, characterID, gemTemplateID, 1, equipItem.IsBound)
	h.checkBagCapacityWarning(ctx, characterID)
	return given, nil
}

func (h *Handler) payGold(ctx *rtmp.RPCContext, characterID, cost int64) bool {
	char, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil || !charHasGold(char, cost) {
		return false
	}
	charDeductGold(char, cost)
	if err := h.charService.Update(ctx.Context, char); err != nil {
		h.logger.Error("gold not taken", zap.Int64("character_id", characterID), zap.Error(err))
		return false
	}
	_ = ctx.Connection.SendCallback("onUPP", charGoldUpdatePayload(char))
	return true
}
