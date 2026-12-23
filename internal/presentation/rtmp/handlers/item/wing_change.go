// New properties or bound properties for a wing: the price is taken for the offer, and the player keeps or refuses it.
package item

import (
	appitem "mcgame-server/internal/application/item"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"
)

func (h *Handler) putPendingWing(characterID int64, pending *pendingWing) {
	h.pendingWingsMu.Lock()
	defer h.pendingWingsMu.Unlock()
	h.pendingWings[characterID] = pending
}

func (h *Handler) takePendingWing(characterID int64) *pendingWing {
	h.pendingWingsMu.Lock()
	defer h.pendingWingsMu.Unlock()
	pending := h.pendingWings[characterID]
	delete(h.pendingWings, characterID)
	return pending
}

func withRolledProps(current, rolled *domainitem.Item) *domainitem.Item {
	changed := copyWing(current)
	for _, key := range []string{"q", "quality", "preNameType", "mainProp1", "mainPropNum1", "mainProp2", "mainPropNum2",
		"prop1", "propNum1", "prop2", "propNum2", "bindMainPropNum1", "bindMainPropNum2"} {
		changed.Properties[key] = rolled.Properties[key]
	}
	return changed
}

func (h *Handler) ChangeWingPrefix(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	request, ok := args[0].(map[string]interface{})
	if !ok {
		return nil, pkgerrors.ErrInvalidArgs
	}
	characterID, ids, err := wingCaller(ctx, []interface{}{request["e"], request["i"]}, 2)
	if err != nil {
		return nil, err
	}
	fail := map[string]interface{}{"f": false}
	wing := h.carriedWing(ctx, characterID, ids[0])
	if wing == nil || !wing.IsBound {
		return fail, nil
	}
	count, ok := appitem.WingPrefixCostFor(wing)
	if !ok {
		return fail, nil
	}
	rolled := h.itemService.RollWing(wing, wing.TemplateID, appitem.WingColor(wing))
	if rolled == nil {
		return fail, nil
	}
	left, ok := h.spend(ctx, characterID, ids[1], appitem.WingPrefixItemID, count, appitem.WingPrefixCost)
	if !ok {
		return fail, nil
	}
	h.putPendingWing(characterID, &pendingWing{wingID: wing.ID, rolled: rolled})
	return map[string]interface{}{
		"f": true, "sid": float64(wing.CalculateSID()), "i": float64(wing.ID), "ii": float64(left.ID),
		"inum": left.StackCount, "n": h.itemDTO(rolled),
	}, nil
}

func (h *Handler) SureChangeWingPrefix(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, decision, err := wingCaller(ctx, args, 1)
	if err != nil {
		return nil, err
	}
	refused := map[string]interface{}{"f": "false"}
	pending := h.takePendingWing(characterID)
	if pending == nil || pending.rolled == nil || decision[0] <= 0 {
		return refused, nil
	}
	wing := h.carriedWing(ctx, characterID, pending.wingID)
	if wing == nil || wing.TemplateID != pending.rolled.TemplateID || wing.ColorCode != pending.rolled.ColorCode {
		return refused, nil
	}
	saved, ok := h.storeWing(ctx, characterID, withRolledProps(wing, pending.rolled))
	if !ok {
		return refused, nil
	}
	return map[string]interface{}{"f": "sure", "e": float64(saved.ID), "i": float64(saved.ID), "n": h.itemDTO(saved)}, nil
}

func (h *Handler) ChangeWingBind(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, ids, err := wingCaller(ctx, args, 2)
	if err != nil {
		return nil, err
	}
	fail := map[string]interface{}{"f": false}
	wing := h.carriedWing(ctx, characterID, ids[0])
	if wing == nil || !wing.IsBound || !appitem.WingCanChangeBind(wing) {
		return fail, nil
	}
	left, ok := h.spend(ctx, characterID, ids[1], appitem.WingBindItemID, appitem.WingBindItemCount, appitem.WingBindCost)
	if !ok {
		return fail, nil
	}
	bind1, bind2 := h.itemService.RollWingBind(wing.TemplateID)
	h.putPendingWing(characterID, &pendingWing{wingID: wing.ID, bind1: bind1, bind2: bind2})
	tpl := h.itemService.GetEquipmentTemplate(wing.TemplateID)
	return map[string]interface{}{
		"f": true, "ii": float64(left.ID), "n": left.StackCount,
		"b1": changeSoulPropertyInt(wing.Properties["bindMainPropNum1"]), "b11": bind1,
		"b2": changeSoulPropertyInt(wing.Properties["bindMainPropNum2"]), "b12": bind2,
		"mainProp1": int(tpl.MainProp1), "mainProp2": int(tpl.MainProp2),
	}, nil
}

func (h *Handler) SureChangeWingBind(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, decision, err := wingCaller(ctx, args, 1)
	if err != nil {
		return nil, err
	}
	refused := map[string]interface{}{"f": "false"}
	pending := h.takePendingWing(characterID)
	if pending == nil || pending.rolled != nil || decision[0] <= 0 {
		return refused, nil
	}
	wing := h.carriedWing(ctx, characterID, pending.wingID)
	if wing == nil {
		return refused, nil
	}
	changed := copyWing(wing)
	changed.Properties["bindMainPropNum1"], changed.Properties["bindMainPropNum2"] = pending.bind1, pending.bind2
	if _, ok := h.storeWing(ctx, characterID, changed); !ok {
		return refused, nil
	}
	return map[string]interface{}{"f": "sure", "b1": pending.bind1, "b2": pending.bind2}, nil
}
