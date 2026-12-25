// Open-sourced by BaoLT

// New quality (changePrefix, sureChangePrefix): the price is taken for the offer, and the player keeps or refuses it.
package item

import (
	"math/rand"
	"strconv"

	appitem "mcgame-server/internal/application/item"
	domainitem "mcgame-server/internal/domain/item"
	gamedatamodels "mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const changePrefixMoneyFactor int64 = 10

type pendingChangePrefix struct {
	rolled   *domainitem.Item
	quality  int
	starLoss int
}

func parseFlexibleBool(arg interface{}) (bool, bool) {
	switch v := arg.(type) {
	case bool:
		return v, true
	case float64:
		return v != 0, true
	case float32:
		return v != 0, true
	case int:
		return v != 0, true
	case int8:
		return v != 0, true
	case int16:
		return v != 0, true
	case int32:
		return v != 0, true
	case int64:
		return v != 0, true
	case uint:
		return v != 0, true
	case uint8:
		return v != 0, true
	case uint16:
		return v != 0, true
	case uint32:
		return v != 0, true
	case uint64:
		return v != 0, true
	case string:
		if v == "true" || v == "1" {
			return true, true
		}
		if v == "false" || v == "0" {
			return false, true
		}
	}

	return false, false
}

func changePrefixCost(equipTemplate *gamedatamodels.EquiptTemplateTemplate) int64 {
	if equipTemplate == nil {
		return 0
	}

	reqLevel := int(equipTemplate.ReqLevel)
	if reqLevel <= 0 {
		reqLevel = int(equipTemplate.ItemLevel)
	}
	if reqLevel <= 0 {
		reqLevel = 1
	}

	return int64(reqLevel*reqLevel) * changePrefixMoneyFactor
}

func (h *Handler) getPendingChangePrefix(characterID int64) (*pendingChangePrefix, bool) {
	h.pendingPrefixChangesMu.Lock()
	defer h.pendingPrefixChangesMu.Unlock()

	pending, ok := h.pendingPrefixChanges[characterID]
	if !ok {
		return nil, false
	}

	copyPending := *pending
	return &copyPending, true
}

func (h *Handler) setPendingChangePrefix(characterID int64, pending *pendingChangePrefix) {
	h.pendingPrefixChangesMu.Lock()
	defer h.pendingPrefixChangesMu.Unlock()

	if pending == nil {
		delete(h.pendingPrefixChanges, characterID)
		return
	}

	copyPending := *pending
	h.pendingPrefixChanges[characterID] = &copyPending
}

func (h *Handler) clearPendingChangePrefix(characterID int64) {
	h.setPendingChangePrefix(characterID, nil)
}

func changePrefixCurrentColorCode(it *domainitem.Item) int {
	if it == nil {
		return 0
	}

	if colorCode := domainitem.NormalizeEquipmentColorCode(it.ColorCode); colorCode > 0 {
		return colorCode
	}

	if it.Properties != nil {
		if quality := craftDisplayInt(it.Properties["q"]); quality > 0 {
			return domainitem.EquipmentColorCodeFromQuality(quality)
		}
		if quality := craftDisplayInt(it.Properties["quality"]); quality > 0 {
			return domainitem.EquipmentColorCodeFromQuality(quality)
		}
		if colorCode := domainitem.EquipmentColorCodeFromDisplayColor(craftDisplayInt(it.Properties["color"])); colorCode > 0 {
			return colorCode
		}
		if colorCode := domainitem.NormalizeEquipmentColorCode(craftDisplayInt(it.Properties["colorCode"])); colorCode > 0 {
			return colorCode
		}
	}

	return 0
}

func changePrefixCurrentQuality(it *domainitem.Item, colorCode int) int {
	if it == nil {
		return 0
	}

	if it.Properties != nil {
		if quality := craftDisplayInt(it.Properties["q"]); quality > 0 {
			return quality
		}
		if quality := craftDisplayInt(it.Properties["quality"]); quality > 0 {
			return quality
		}
	}

	prefixType := domainitem.ResolveEquipmentPrefixType(nil, colorCode)
	if it.Properties != nil {
		prefixType = domainitem.ResolveEquipmentPrefixType(it.Properties["preNameType"], colorCode)
	}
	if prefixType <= 0 {
		prefixType = 1
	}

	return ((colorCode - 1) * 5) + prefixType
}

func cloneChangePrefixProperties(properties map[string]interface{}) map[string]interface{} {
	if len(properties) == 0 {
		return make(map[string]interface{})
	}

	cloned := make(map[string]interface{}, len(properties))
	for key, value := range properties {
		cloned[key] = value
	}
	return cloned
}

func withRefinedProps(current *domainitem.Item, pending *pendingChangePrefix) *domainitem.Item {
	changed := withRolledProps(current, pending.rolled)
	for _, key := range []string{"color", "element", "activeProp", "activePropNum"} {
		changed.Properties[key] = pending.rolled.Properties[key]
	}
	changed.ColorCode = pending.rolled.ColorCode
	changed.StarLevel = max(0, current.StarLevel-pending.starLoss)
	changed.Properties["upgradeNum"] = changed.StarLevel
	return changed
}

func (h *Handler) ChangePrefix(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}
	gearID, refs, ok := parseGearRequest(args[0])
	if !ok {
		return nil, pkgerrors.ErrInvalidArgs
	}
	fail := map[string]interface{}{"f": false}
	h.clearPendingChangePrefix(characterID)
	gear, tpl := h.carriedGear(ctx, characterID, gearID)
	if gear == nil || !gear.IsBound {
		return fail, nil
	}
	materials, level, ok := h.gearMaterials(ctx, characterID, tpl, refs)
	if !ok {
		return fail, nil
	}
	current := gearQuality(gear)
	quality, starLoss, ok := appitem.RefineQuality(appitem.RefineNewQuality, level, current, craftEquipmentLevel(tpl), rand.Intn)
	if !ok {
		return fail, nil
	}
	rolled := h.itemService.RollRefined(gear, gear.TemplateID, quality, starLoss)
	if rolled == nil || !h.payForGear(ctx, characterID, changePrefixCost(tpl), materials) {
		return fail, nil
	}
	h.setPendingChangePrefix(characterID, &pendingChangePrefix{rolled: rolled, quality: current, starLoss: starLoss})
	h.logger.Info("ChangePrefix: offer made", zap.Int64("character_id", characterID), zap.Int64("equipment_id", gear.ID),
		zap.Int("material_level", level), zap.Int("old_quality", current), zap.Int("quality", quality))
	return map[string]interface{}{
		"f": true, "equIns": h.itemDTO(rolled), "oldEquIns": h.itemDTO(gear),
		"sid": float64(gear.CalculateSID()), "i": float64(gear.ID),
	}, nil
}

func (h *Handler) SureChangePrefix(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, decision, err := wingCaller(ctx, args, 1)
	if err != nil {
		return nil, err
	}
	refused := map[string]interface{}{"f": false}
	pending, ok := h.getPendingChangePrefix(characterID)
	h.clearPendingChangePrefix(characterID)
	if !ok || decision[0] <= 0 {
		return refused, nil
	}
	gear, _ := h.carriedGear(ctx, characterID, pending.rolled.ID)
	if gear == nil || gear.TemplateID != pending.rolled.TemplateID || gearQuality(gear) != pending.quality {
		return refused, nil
	}
	saved, ok := h.storeGear(ctx, characterID, withRefinedProps(gear, pending))
	if !ok {
		return refused, nil
	}
	h.announceGear(ctx, characterID, saved)
	h.logger.Info("SureChangePrefix: offer kept", zap.Int64("character_id", characterID), zap.Int64("equipment_id", saved.ID), zap.Int("star_level", saved.StarLevel))
	return map[string]interface{}{"f": true, "e": float64(saved.ID), "i": float64(saved.ID), "n": h.itemDTO(saved)}, nil
}
