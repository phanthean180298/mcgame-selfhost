// Pet equipment calls of the equipment panel: level, colour, new properties and new bound properties.
// Only bound equipment in the bag or on a pet can be changed, and the price is taken before the result is rolled.
package item

import (
	"math/rand"
	"strconv"

	appitem "mcgame-server/internal/application/item"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	petEquipLowMaterial = "Không đủ nguyên liệu hoặc bạc."
	petEquipNotBound    = "Trang bị pet phải khóa."
	petEquipTooHigh     = "Pet chưa mặc được trang bị cấp sau, hãy tháo ra trước khi thăng cấp."
)

func (h *Handler) carriedPetEquip(ctx *rtmp.RPCContext, characterID, itemID int64) (*domainitem.Item, *models.EquiptTemplateTemplate) {
	it, err := h.itemService.GetItemByID(ctx.Context, characterID, itemID)
	if err != nil || it == nil || !isWorkPlace(it, true) {
		return nil, nil
	}
	tpl := h.itemService.PetEquipTemplate(it)
	if tpl == nil {
		return nil, nil
	}
	return it, tpl
}

func (h *Handler) storePetEquip(ctx *rtmp.RPCContext, characterID int64, changed *domainitem.Item) (*domainitem.Item, bool) {
	saved, err := h.itemService.SavePetEquip(ctx.Context, characterID, changed)
	if err != nil {
		h.logger.Error("pet equipment not saved", zap.Int64("character_id", characterID), zap.Int64("item_id", changed.ID), zap.Error(err))
		return nil, false
	}
	_ = ctx.Connection.SendCallback("onAddCharactorSlot", h.itemDTO(saved))
	h.refreshWearer(ctx, characterID, saved)
	return saved, true
}

func (h *Handler) PetEquLevelUp(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, ids, err := wingCaller(ctx, args, 2)
	if err != nil {
		return nil, err
	}
	fail := map[string]interface{}{"flag": false}
	it, tpl := h.carriedPetEquip(ctx, characterID, ids[0])
	if it == nil {
		return fail, nil
	}
	if !it.IsBound {
		fail["msg"] = petEquipNotBound
		return fail, nil
	}
	cost, nextID, ok := h.itemService.PetEquipLevelCost(tpl)
	if !ok {
		return fail, nil
	}
	raised := h.itemService.RaisePetEquip(it, nextID)
	if raised == nil {
		return fail, nil
	}
	if raised.SlotType == domainitem.SlotTypePetEquipped && (h.petService == nil || !h.petService.CanStayWorn(ctx.Context, characterID, raised)) {
		fail["msg"] = petEquipTooHigh
		return fail, nil
	}
	left, ok := h.spend(ctx, characterID, ids[1], cost.ItemID, cost.Count, cost.Silver)
	if !ok {
		fail["msg"] = petEquipLowMaterial
		return fail, nil
	}
	saved, ok := h.storePetEquip(ctx, characterID, raised)
	if !ok {
		return fail, nil
	}
	next := 0
	if after := h.itemService.PetEquipTemplate(saved); after != nil {
		next = max(0, int(after.NextEquTid))
	}
	return map[string]interface{}{
		"flag": true, "i": float64(saved.ID), "sid": float64(saved.CalculateSID()), "tid": saved.TemplateID,
		"num": left.StackCount, "next": next,
	}, nil
}

func (h *Handler) PetEquModColor(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, ids, err := wingCaller(ctx, args, 2)
	if err != nil {
		return nil, err
	}
	fail := map[string]interface{}{"flag": false, "num": 0}
	it, tpl := h.carriedPetEquip(ctx, characterID, ids[0])
	if it == nil {
		return fail, nil
	}
	if !it.IsBound {
		fail["msg"] = petEquipNotBound
		return fail, nil
	}
	color := appitem.EquipmentColor(it)
	cost, ok := appitem.PetEquipColorCost(tpl, color)
	if !ok {
		return fail, nil
	}
	if _, ok := h.spend(ctx, characterID, ids[1], cost.ItemID, cost.Count, cost.Silver); !ok {
		fail["msg"] = petEquipLowMaterial
		return fail, nil
	}
	fail["num"] = cost.Count
	if rand.Intn(100) >= cost.Rate {
		return fail, nil
	}
	rolled := h.itemService.RollPetEquip(it, color+1)
	if rolled == nil {
		return fail, nil
	}
	saved, ok := h.storePetEquip(ctx, characterID, rolled)
	if !ok {
		return fail, nil
	}
	return map[string]interface{}{"flag": true, "i": float64(saved.ID), "sid": float64(saved.CalculateSID()), "c": strconv.Itoa(color + 1), "num": cost.Count}, nil
}

func (h *Handler) PetEquModPre(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, ids, err := wingCaller(ctx, args, 2)
	if err != nil {
		return nil, err
	}
	fail := map[string]interface{}{"f": false}
	it, tpl := h.carriedPetEquip(ctx, characterID, ids[0])
	if it == nil || !it.IsBound {
		return fail, nil
	}
	color := appitem.EquipmentColor(it)
	cost, ok := appitem.PetEquipPrefixCost(tpl, color)
	rolled := h.itemService.RollPetEquip(it, color)
	if !ok || rolled == nil {
		return fail, nil
	}
	left, ok := h.spend(ctx, characterID, ids[1], cost.ItemID, cost.Count, cost.Silver)
	if !ok {
		return fail, nil
	}
	h.putPendingWing(characterID, &pendingWing{wingID: it.ID, rolled: rolled})
	return map[string]interface{}{
		"f": true, "i": float64(it.ID), "ii": float64(left.ID), "n": left.StackCount,
		"oldIns": h.itemDTO(it), "newIns": h.itemDTO(rolled),
	}, nil
}

func (h *Handler) SurePetEquModPre(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, decision, err := wingCaller(ctx, args, 1)
	if err != nil {
		return nil, err
	}
	refused := map[string]interface{}{"f": "false"}
	pending := h.takePendingWing(characterID)
	if pending == nil || pending.rolled == nil || decision[0] <= 0 {
		return refused, nil
	}
	it, _ := h.carriedPetEquip(ctx, characterID, pending.wingID)
	if it == nil || it.TemplateID != pending.rolled.TemplateID || it.ColorCode != pending.rolled.ColorCode {
		return refused, nil
	}
	saved, ok := h.storePetEquip(ctx, characterID, withRolledProps(it, pending.rolled))
	if !ok {
		return refused, nil
	}
	return map[string]interface{}{"f": "sure", "n": h.itemDTO(saved)}, nil
}

func (h *Handler) PetEquModBind(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, ids, err := wingCaller(ctx, args, 2)
	if err != nil {
		return nil, err
	}
	fail := map[string]interface{}{"f": false}
	it, tpl := h.carriedPetEquip(ctx, characterID, ids[0])
	if it == nil || !it.IsBound {
		return fail, nil
	}
	cost, ok := appitem.PetEquipBindCost(tpl)
	if !ok {
		return fail, nil
	}
	left, ok := h.spend(ctx, characterID, ids[1], cost.ItemID, cost.Count, cost.Silver)
	if !ok {
		return fail, nil
	}
	bind1, bind2 := h.itemService.RollPetEquipBind(it.TemplateID, appitem.EquipmentColor(it))
	h.putPendingWing(characterID, &pendingWing{wingID: it.ID, bind1: bind1, bind2: bind2})
	return map[string]interface{}{
		"f": true, "ii": float64(left.ID), "n": left.StackCount,
		"b1": changeSoulPropertyInt(it.Properties["bindMainPropNum1"]), "b11": bind1,
		"b2": changeSoulPropertyInt(it.Properties["bindMainPropNum2"]), "b12": bind2,
		"mainProp1": int(tpl.MainProp1), "mainProp2": int(tpl.MainProp2),
	}, nil
}

func (h *Handler) SurePetEquModBind(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, decision, err := wingCaller(ctx, args, 1)
	if err != nil {
		return nil, err
	}
	refused := map[string]interface{}{"f": "false"}
	pending := h.takePendingWing(characterID)
	if pending == nil || pending.rolled != nil || decision[0] <= 0 {
		return refused, nil
	}
	it, _ := h.carriedPetEquip(ctx, characterID, pending.wingID)
	if it == nil {
		return refused, nil
	}
	changed := copyWing(it)
	changed.Properties["bindMainPropNum1"], changed.Properties["bindMainPropNum2"] = pending.bind1, pending.bind2
	if _, ok := h.storePetEquip(ctx, characterID, changed); !ok {
		return refused, nil
	}
	return map[string]interface{}{"f": "sure", "b1": pending.bind1, "b2": pending.bind2}, nil
}

func (h *Handler) RepairPetEquip(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 2 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	return h.Repair(ctx, args[1:])
}
