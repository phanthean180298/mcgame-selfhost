// Open-sourced by BaoLT

// New element (changeElement, sureChangeElement) for bound gear: one material of level 5 or more and 30000 silver.
package item

import (
	"math/rand"

	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	changeElementMoneyCost     int64 = 30000
	changeElementMaterialLevel       = 5
)

type pendingChangeElement struct {
	equipmentID int64
	newElement  int
}

func changeElementRoll(currentElement int) int {
	for {
		e := rand.Intn(6) + 1
		if e != currentElement {
			return e
		}
	}
}

func (h *Handler) getPendingChangeElement(characterID int64) (*pendingChangeElement, bool) {
	h.pendingChangeElementsMu.Lock()
	defer h.pendingChangeElementsMu.Unlock()

	pending, ok := h.pendingChangeElements[characterID]
	if !ok {
		return nil, false
	}

	copy := *pending
	return &copy, true
}

func (h *Handler) setPendingChangeElement(characterID int64, pending *pendingChangeElement) {
	h.pendingChangeElementsMu.Lock()
	defer h.pendingChangeElementsMu.Unlock()

	if pending == nil {
		delete(h.pendingChangeElements, characterID)
		return
	}

	copy := *pending
	h.pendingChangeElements[characterID] = &copy
}

func (h *Handler) clearPendingChangeElement(characterID int64) {
	h.setPendingChangeElement(characterID, nil)
}

func (h *Handler) refineMaterial(ctx *rtmp.RPCContext, characterID, idx int64, rawTemp interface{}, templateID int) *domainitem.Item {
	temp, _ := parseFlexibleBool(rawTemp)
	it := h.featherItem(ctx, characterID, craftMaterialRef{idx: idx, tempBagFlag: temp})
	if it == nil || templateID <= 0 || it.TemplateID != templateID || craftMaterialLevel(h.gameData, it) < changeElementMaterialLevel {
		return nil
	}
	return it
}

func (h *Handler) ChangeElement(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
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
	material := h.refineMaterial(ctx, characterID, n[1], args[2], int(tpl.RequireItem1))
	if material == nil || !h.payForGear(ctx, characterID, changeElementMoneyCost, []gearMaterial{{item: material, count: 1}}) {
		return fail, nil
	}
	current := changeSoulPropertyInt(gear.Properties["element"])
	element := changeElementRoll(current)
	h.setPendingChangeElement(characterID, &pendingChangeElement{equipmentID: gear.ID, newElement: element})
	h.logger.Info("ChangeElement: offer made", zap.Int64("character_id", characterID), zap.Int64("equipment_id", gear.ID), zap.Int("old", current), zap.Int("new", element))
	return map[string]interface{}{
		"f": true, "ii": float64(material.ID), "n": float64(h.stackLeft(ctx, characterID, material.ID)),
		"e": element, "b": current, "ei": element,
	}, nil
}

func (h *Handler) stackLeft(ctx *rtmp.RPCContext, characterID, itemID int64) int {
	it, err := h.itemService.GetItemByID(ctx.Context, characterID, itemID)
	if err != nil || it == nil {
		return 0
	}
	return it.StackCount
}

func (h *Handler) SureChangeElement(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, decision, err := wingCaller(ctx, args, 1)
	if err != nil {
		return nil, err
	}
	refused := map[string]interface{}{"f": "false"}
	pending, ok := h.getPendingChangeElement(characterID)
	h.clearPendingChangeElement(characterID)
	if !ok || decision[0] <= 0 {
		return refused, nil
	}
	gear, _ := h.carriedGear(ctx, characterID, pending.equipmentID)
	if gear == nil {
		return refused, nil
	}
	changed := copyWing(gear)
	changed.Properties["element"] = pending.newElement
	if _, ok := h.storeGear(ctx, characterID, changed); !ok {
		return refused, nil
	}
	return map[string]interface{}{"f": "true", "e": pending.newElement}, nil
}
