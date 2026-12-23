// Open-sourced by BaoLT

// Opening a monster heart item puts its heart into the heart bag, and opening a heart crystal adds one
// crystal to the character. The heart's id is in the item's propl_num. The item is spent first and given
// back when the heart cannot be stored.
package item

import (
	"strings"

	appmonsterheart "mcgame-server/internal/application/monsterheart"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

const heartItemPrefix = "Ma Tâm ("

func (h *Handler) isHeartItem(it *domainitem.Item) bool {
	if it == nil || h.monsterHearts == nil || h.gameData == nil {
		return false
	}
	if it.TemplateID == appmonsterheart.CrystalItemID {
		return true
	}
	tpl := h.gameData.GetItem(it.TemplateID)
	return tpl != nil && strings.HasPrefix(tpl.Name, heartItemPrefix) && h.monsterHearts.Known(int(tpl.ProplNum))
}

func (h *Handler) useHeartItem(ctx *rtmp.RPCContext, characterID int64, it *domainitem.Item, count int) (interface{}, error) {
	sid := it.CalculateSID()
	left, gone, err := h.itemService.ConsumeItemStackByID(ctx.Context, characterID, it.ID, count)
	if err != nil {
		return rtmp.ErrorToResponse(err), nil
	}
	if err := h.storeHeart(ctx, characterID, it.TemplateID, count); err != nil {
		h.logger.Error("heart item not opened", zap.Int64("character_id", characterID), zap.Int("template_id", it.TemplateID), zap.Error(err))
		if _, backErr := h.itemService.AddItemWithBind(ctx.Context, characterID, it.TemplateID, it.ItemType, count, it.IsBound); backErr != nil {
			h.logger.Error("heart item not given back", zap.Int64("character_id", characterID), zap.Int("template_id", it.TemplateID), zap.Int("count", count), zap.Error(backErr))
		}
		return rtmp.ErrorToResponse(err), nil
	}
	if gone {
		_ = ctx.Connection.SendCallback("onDelCharactorSlot", float64(it.ID), float64(sid))
	} else {
		_ = ctx.Connection.SendCallback("onAddCharactorSlot", h.itemDTO(left))
	}
	return map[string]interface{}{"success": true, "itemId": it.ID, "effects": []interface{}{}}, nil
}

func (h *Handler) storeHeart(ctx *rtmp.RPCContext, characterID int64, templateID, count int) error {
	if templateID == appmonsterheart.CrystalItemID {
		if _, err := h.monsterHearts.AddCrystals(ctx.Context, characterID, count); err != nil {
			return err
		}
		_ = ctx.Connection.SendCallback("onAddMoney", float64(characterID), "mhjingshi", float64(count))
		return nil
	}
	tpl := h.gameData.GetItem(templateID)
	state, kind, err := h.monsterHearts.AddHearts(ctx.Context, characterID, int(tpl.ProplNum), count)
	if err != nil {
		return err
	}
	_ = ctx.Connection.SendCallback("updateMonsterHeartBagByType", state.Encode()["bag"], kind)
	_ = ctx.Connection.SendCallback("onMidNote", "Nhận được "+tpl.Name)
	return nil
}
