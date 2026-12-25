// Return charms: each one carries its owner to the town its original text names. The charm is spent first
// and is not used in a battle, below its level, or when its owner already stands in that town.
package item

import (
	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"
)

var returnCharmTowns = map[int]int{
	3: 1, 286: 9, 287: 10, 711: 11, 712: 12, 713: 32, 714: 39, 715: 13, 716: 38, 717: 31, 999: 25,
}

func (h *Handler) useReturnCharm(ctx *rtmp.RPCContext, char *domainchar.Character, charm *domainitem.Item) (interface{}, bool) {
	town, ok := returnCharmTowns[charm.TemplateID]
	if !ok || charm.IsEquipment() {
		return nil, false
	}
	if note := h.returnCharmRefusal(ctx, char, charm, town); note != "" {
		_ = ctx.Connection.SendCallback("onSystemMidMsgOrNote", note)
		return nil, true
	}

	oldSID := charm.CalculateSID()
	left, deleted, err := h.itemService.ConsumeItemStack(ctx.Context, char.ID, charm.ID, 1)
	if err != nil {
		return rtmp.ErrorToResponse(err), true
	}
	if deleted || left == nil {
		_ = ctx.Connection.SendCallback("onDelCharactorSlot", float64(charm.ID), float64(oldSID))
	} else {
		_ = ctx.Connection.SendCallback("onAddCharactorSlot", h.itemDTO(left))
	}
	if err := h.performTransport(ctx, char.ID, town, false, charm.TemplateID); err != nil {
		return rtmp.ErrorToResponse(err), true
	}
	return map[string]interface{}{"success": true, "itemId": charm.ID, "effects": []interface{}{}}, true
}

func (h *Handler) returnCharmRefusal(ctx *rtmp.RPCContext, char *domainchar.Character, charm *domainitem.Item, town int) string {
	if !h.isTeleportableMap(town) || h.sceneService == nil || h.sceneManager == nil {
		return noteNotUsableYet
	}
	if tpl := h.gameData.GetItem(charm.TemplateID); tpl == nil || char.Level < int(tpl.ReqLevel) {
		return "Cấp độ không đủ!"
	}
	if ctx.Connection.IsInBattle() {
		return noteNotInBattle
	}
	if current, _ := ctx.Connection.GetSceneInfo(); current == town {
		return "Bạn đang ở nơi này rồi."
	}
	return ""
}
