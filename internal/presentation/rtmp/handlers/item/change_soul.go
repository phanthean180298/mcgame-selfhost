// Open-sourced by BaoLT

// New soul property (changeSoul, sureChangeSoul) for bound gear of the best purple or better that has a soul.
// Full change: one stone, new type and value, the player keeps or refuses it.
// Part change: double price, the type stays, and a lower value than before changes nothing.
package item

import (
	appitem "mcgame-server/internal/application/item"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	changeSoulMoneyCost     int64 = 50000
	changeSoulFull                = 1
	changeSoulPart                = 2
	changeSoulLowestQuality       = 15
)

var changeSoulMaterialByLevel = [...]struct{ maxLevel, templateID int }{
	{60, 1659},
	{80, 1660},
	{100, 1661},
	{999, 1662},
}

type pendingChangeSoul struct {
	equipmentID   int64
	activeProp    int
	activePropNum int
}

func changeSoulRequiredMaterial(reqLevel int) int {
	for _, entry := range changeSoulMaterialByLevel {
		if reqLevel <= entry.maxLevel {
			return entry.templateID
		}
	}
	return changeSoulMaterialByLevel[len(changeSoulMaterialByLevel)-1].templateID
}

func changeSoulReadCurrentProp(it *domainitem.Item) (int, int) {
	if it == nil || it.Properties == nil {
		return 0, 0
	}
	propType := changeSoulPropertyInt(it.Properties["activeProp"])
	propNum := changeSoulPropertyInt(it.Properties["activePropNum"])
	return propType, propNum
}

func changeSoulPropertyInt(value interface{}) int {
	switch v := value.(type) {
	case int:
		return v
	case int64:
		return int(v)
	case float64:
		return int(v)
	case nil:
		return 0
	default:
		return 0
	}
}

func (h *Handler) getPendingChangeSoul(characterID int64) (*pendingChangeSoul, bool) {
	h.pendingChangeSoulsMu.Lock()
	defer h.pendingChangeSoulsMu.Unlock()

	pending, ok := h.pendingChangeSouls[characterID]
	if !ok {
		return nil, false
	}

	copy := *pending
	return &copy, true
}

func (h *Handler) setPendingChangeSoul(characterID int64, pending *pendingChangeSoul) {
	h.pendingChangeSoulsMu.Lock()
	defer h.pendingChangeSoulsMu.Unlock()

	if pending == nil {
		delete(h.pendingChangeSouls, characterID)
		return
	}

	copy := *pending
	h.pendingChangeSouls[characterID] = &copy
}

func (h *Handler) clearPendingChangeSoul(characterID int64) {
	h.setPendingChangeSoul(characterID, nil)
}

func (h *Handler) ChangeSoul(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, n, err := wingCaller(ctx, args, 3)
	if err != nil {
		return nil, err
	}
	stones := int(n[2])
	if stones != changeSoulFull && stones != changeSoulPart {
		return nil, pkgerrors.ErrInvalidArgs
	}
	fail := map[string]interface{}{"f": false}
	gear, tpl := h.carriedGear(ctx, characterID, n[0])
	if gear == nil || !gear.IsBound || gearQuality(gear) < changeSoulLowestQuality || !appitem.HasSoul(gear, tpl) {
		return fail, nil
	}
	oldType, oldNum := changeSoulReadCurrentProp(gear)
	left, ok := h.spend(ctx, characterID, n[1], changeSoulRequiredMaterial(int(tpl.ReqLevel)), stones, changeSoulMoneyCost*int64(stones))
	if !ok {
		return fail, nil
	}
	h.clearPendingChangeSoul(characterID)
	newType := oldType
	if stones == changeSoulFull || oldType <= 0 {
		newType = appitem.RollSoulType()
	}
	newNum := appitem.RollSoulNum(newType)
	answer := map[string]interface{}{"f": true, "ii": float64(left.ID), "n": float64(left.StackCount), "ap": oldType}
	h.logger.Info("ChangeSoul: rolled", zap.Int64("character_id", characterID), zap.Int64("equipment_id", gear.ID),
		zap.Int("stones", stones), zap.Int("old_type", oldType), zap.Int("old_num", oldNum), zap.Int("new_num", newNum))
	if stones == changeSoulPart && oldType > 0 {
		if newNum > oldNum {
			if _, ok := h.storeSoul(ctx, characterID, gear, oldType, newNum); !ok {
				return fail, nil
			}
		}
		answer["type"], answer["apn"], answer["apro"] = "2", max(oldNum, newNum), newNum
		answer["apropnum"], answer["apropnu"] = oldNum, oldNum
		return answer, nil
	}
	h.setPendingChangeSoul(characterID, &pendingChangeSoul{equipmentID: gear.ID, activeProp: newType, activePropNum: newNum})
	answer["type"], answer["apn"], answer["apro"], answer["apropnum"] = "1", oldNum, newType, newNum
	return answer, nil
}

func (h *Handler) storeSoul(ctx *rtmp.RPCContext, characterID int64, gear *domainitem.Item, propType, propNum int) (*domainitem.Item, bool) {
	changed := copyWing(gear)
	changed.Properties["activeProp"], changed.Properties["activePropNum"] = propType, propNum
	return h.storeGear(ctx, characterID, changed)
}

func (h *Handler) SureChangeSoul(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, decision, err := wingCaller(ctx, args, 1)
	if err != nil {
		return nil, err
	}
	refused := map[string]interface{}{"f": "false"}
	pending, ok := h.getPendingChangeSoul(characterID)
	h.clearPendingChangeSoul(characterID)
	if !ok || decision[0] <= 0 {
		return refused, nil
	}
	gear, _ := h.carriedGear(ctx, characterID, pending.equipmentID)
	if gear == nil {
		return refused, nil
	}
	if _, ok := h.storeSoul(ctx, characterID, gear, pending.activeProp, pending.activePropNum); !ok {
		return refused, nil
	}
	return map[string]interface{}{"f": "true", "activeProp": pending.activeProp, "activePropNum": pending.activePropNum}, nil
}
