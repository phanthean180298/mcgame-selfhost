// Open-sourced by BaoLT

// New bound property values (changeBind, sureChangeBind) for bound gear: one material of level 5 or more and
// 30000 silver. The values go from 0 to the template's number times the quality factor, as the item tip shows.
package item

import (
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const changeBindMoneyCost int64 = 30000

type pendingChangeBind struct {
	equipmentID int64
	newBindNum1 int
	newBindNum2 int
}

func (h *Handler) getPendingChangeBind(characterID int64) (*pendingChangeBind, bool) {
	h.pendingChangeBindsMu.Lock()
	defer h.pendingChangeBindsMu.Unlock()

	pending, ok := h.pendingChangeBinds[characterID]
	if !ok {
		return nil, false
	}

	copy := *pending
	return &copy, true
}

func (h *Handler) setPendingChangeBind(characterID int64, pending *pendingChangeBind) {
	h.pendingChangeBindsMu.Lock()
	defer h.pendingChangeBindsMu.Unlock()

	if pending == nil {
		delete(h.pendingChangeBinds, characterID)
		return
	}

	copy := *pending
	h.pendingChangeBinds[characterID] = &copy
}

func (h *Handler) clearPendingChangeBind(characterID int64) {
	h.setPendingChangeBind(characterID, nil)
}

func (h *Handler) ChangeBind(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, n, err := wingCaller(ctx, args, 2)
	if err != nil {
		return nil, err
	}
	if len(args) < 3 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	fail := map[string]interface{}{"f": false}
	gear, tpl := h.carriedGear(ctx, characterID, n[0])
	if gear == nil || !gear.IsBound {
		return fail, nil
	}
	material := h.refineMaterial(ctx, characterID, n[1], args[2], int(tpl.RequireItem2))
	if material == nil || !h.payForGear(ctx, characterID, changeBindMoneyCost, []gearMaterial{{item: material, count: 1}}) {
		return fail, nil
	}
	old1, old2 := changeSoulPropertyInt(gear.Properties["bindMainPropNum1"]), changeSoulPropertyInt(gear.Properties["bindMainPropNum2"])
	new1, new2 := h.itemService.RollEquipmentBind(gear.TemplateID, gearQuality(gear))
	h.setPendingChangeBind(characterID, &pendingChangeBind{equipmentID: gear.ID, newBindNum1: new1, newBindNum2: new2})
	h.logger.Info("ChangeBind: offer made", zap.Int64("character_id", characterID), zap.Int64("equipment_id", gear.ID),
		zap.Int("old1", old1), zap.Int("old2", old2), zap.Int("new1", new1), zap.Int("new2", new2))
	return map[string]interface{}{
		"f": true, "ii": float64(material.ID), "n": float64(h.stackLeft(ctx, characterID, material.ID)),
		"b1": old1, "b11": new1, "b2": old2, "b12": new2,
		"mainProp1": int(tpl.MainProp1), "mainProp2": int(tpl.MainProp2),
	}, nil
}

func (h *Handler) SureChangeBind(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, decision, err := wingCaller(ctx, args, 1)
	if err != nil {
		return nil, err
	}
	refused := map[string]interface{}{"f": "false"}
	pending, ok := h.getPendingChangeBind(characterID)
	h.clearPendingChangeBind(characterID)
	if !ok || decision[0] <= 0 {
		return refused, nil
	}
	gear, _ := h.carriedGear(ctx, characterID, pending.equipmentID)
	if gear == nil {
		return refused, nil
	}
	changed := copyWing(gear)
	changed.Properties["bindMainPropNum1"], changed.Properties["bindMainPropNum2"] = pending.newBindNum1, pending.newBindNum2
	if _, ok := h.storeGear(ctx, characterID, changed); !ok {
		return refused, nil
	}
	return map[string]interface{}{"f": "sure", "b1": pending.newBindNum1, "b2": pending.newBindNum2}, nil
}
