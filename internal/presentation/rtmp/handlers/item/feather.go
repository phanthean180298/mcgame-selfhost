// Feather calls of the wing panel: read a wing, set and remove feathers, upgrade five to one, and mix by formula.
package item

import (
	"math/rand"
	"sort"
	"strconv"

	appitem "mcgame-server/internal/application/item"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	featherWrongMaterials = -1
	featherWrongLuck      = -2
)

func featherRef(raw interface{}) (craftMaterialRef, bool) {
	entry, ok := raw.(map[string]interface{})
	if !ok {
		return craftMaterialRef{}, false
	}
	id, ok := parseFlexibleInt64(entry["idx"])
	temp, _ := parseFlexibleBool(entry["flag"])
	return craftMaterialRef{idx: id, tempBagFlag: temp}, ok
}

func (h *Handler) featherItem(ctx *rtmp.RPCContext, characterID int64, ref craftMaterialRef) *domainitem.Item {
	it, err := h.getCraftMaterialItem(ctx, characterID, ref)
	if err != nil || it == nil || it.IsEquipment() || it.CharacterID != characterID || it.StackCount < 1 {
		return nil
	}
	if it.SlotType != domainitem.SlotTypeBag && it.SlotType != domainitem.SlotTypeTempBag {
		return nil
	}
	return it
}

func (h *Handler) luckItem(ctx *rtmp.RPCContext, characterID, itemID int64, templateID, count int) (*domainitem.Item, bool) {
	if count <= 0 {
		return nil, count == 0
	}
	it := h.featherItem(ctx, characterID, craftMaterialRef{idx: itemID})
	return it, it != nil && it.TemplateID == templateID && it.StackCount >= count
}

func (h *Handler) giveFeather(ctx *rtmp.RPCContext, characterID int64, templateID, count int, bound bool) bool {
	given, err := h.itemService.AddItemWithBindAndColor(ctx.Context, characterID, templateID, domainitem.ItemTypeMaterial, count, bound, 0)
	if err != nil {
		h.logger.Error("feather not given", zap.Int64("character_id", characterID), zap.Int("template_id", templateID), zap.Int("count", count), zap.Error(err))
		return false
	}
	_ = ctx.Connection.SendCallback("onAddCharactorSlot", h.itemDTO(given))
	return true
}

func (h *Handler) bagHasRoom(ctx *rtmp.RPCContext, characterID int64) bool {
	if _, err := h.itemService.FirstFreeSlot(ctx.Context, characterID, domainitem.SlotTypeBag); err != nil {
		_ = ctx.Connection.SendCallback("onMidNote", "Túi đồ đã đầy.")
		return false
	}
	return true
}

func (h *Handler) GetFeatherData(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, ids, err := wingCaller(ctx, args, 1)
	if err != nil {
		return nil, err
	}
	wing := h.carriedWing(ctx, characterID, ids[0])
	if wing == nil {
		return nil, nil
	}
	return h.itemDTO(wing), nil
}

func (h *Handler) AddWingFeather(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, ids, err := wingCaller(ctx, args, 1)
	if err != nil {
		return nil, err
	}
	if len(args) < 2 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	refs, ok := args[1].(map[string]interface{})
	wing := h.carriedWing(ctx, characterID, ids[0])
	if !ok || wing == nil {
		return 0, nil
	}
	slots := make([]int, 0, len(refs))
	for key := range refs {
		if slot, err := strconv.Atoi(key); err == nil {
			slots = append(slots, slot)
		}
	}
	sort.Ints(slots)
	changed, count := copyWing(wing), 0
	for _, slot := range slots {
		ref, ok := featherRef(refs[strconv.Itoa(slot)])
		if !ok {
			continue
		}
		feather := h.featherItem(ctx, characterID, ref)
		if feather == nil || !appitem.CanSetFeather(changed, slot, h.gameData.GetItem(feather.TemplateID), h.gameData.GetItem) {
			continue
		}
		templateID, bound := feather.TemplateID, feather.IsBound
		if _, ok := h.takeStack(ctx, characterID, feather, 1); !ok {
			continue
		}
		changed.Properties["t"+strconv.Itoa(slot)] = templateID
		changed.IsBound = changed.IsBound || bound
		count++
	}
	if count == 0 {
		return 0, nil
	}
	if _, ok := h.storeWing(ctx, characterID, changed); !ok {
		return 0, nil
	}
	return count, nil
}

func (h *Handler) FeatherDel(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, n, err := wingCaller(ctx, args, 2)
	if err != nil {
		return nil, err
	}
	wing, slot := h.carriedWing(ctx, characterID, n[0]), int(n[1])
	if wing == nil {
		return false, nil
	}
	feather := h.gameData.GetItem(appitem.GetHoleGemTemplateID(wing.Properties, slot))
	if !appitem.IsFeather(feather) || !h.bagHasRoom(ctx, characterID) {
		return false, nil
	}
	cost, ok := appitem.FeatherRemovalCost(feather)
	if !ok || !h.paySilver(ctx, characterID, cost) {
		return false, nil
	}
	changed := copyWing(wing)
	changed.Properties["t"+strconv.Itoa(slot)] = 0
	if _, ok := h.storeWing(ctx, characterID, changed); !ok {
		return false, nil
	}
	return h.giveFeather(ctx, characterID, int(feather.ID), 1, true), nil
}

func (h *Handler) FeatherUpdate(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, n, err := wingCaller(ctx, args, 3)
	if err != nil {
		return nil, err
	}
	once, temp := true, false
	if len(args) > 3 {
		once, _ = parseFlexibleBool(args[3])
	}
	if len(args) > 4 {
		temp, _ = parseFlexibleBool(args[4])
	}
	luckCount := max(0, int(n[2]))
	feather := h.featherItem(ctx, characterID, craftMaterialRef{idx: n[0], tempBagFlag: temp})
	if feather == nil || feather.StackCount < appitem.FeatherUpgradeCount {
		return nil, nil
	}
	tpl := h.gameData.GetItem(feather.TemplateID)
	if !appitem.IsFeather(tpl) || luckCount > appitem.FeatherLuckLimit(tpl) || h.gameData.GetItem(int(tpl.NextJewelTid)) == nil {
		return nil, nil
	}
	rate, ok := appitem.FeatherUpgradeRate(tpl, luckCount)
	luck, okLuck := h.luckItem(ctx, characterID, n[1], appitem.FeatherLuckID, luckCount)
	if !ok || !okLuck || !h.bagHasRoom(ctx, characterID) {
		return nil, nil
	}
	tries := 1
	if !once {
		tries = feather.StackCount / appitem.FeatherUpgradeCount
		if luck != nil {
			tries = min(tries, luck.StackCount/luckCount)
		}
	}
	bound := feather.IsBound || (luck != nil && luck.IsBound)
	left, ok := h.takeStack(ctx, characterID, feather, tries*appitem.FeatherUpgradeCount)
	if !ok {
		return nil, nil
	}
	answer := map[string]interface{}{"slotId": float64(n[0]), "num": left.StackCount, "lSid": float64(n[1]), "lnum": 0}
	if luck != nil {
		luckLeft, ok := h.takeStack(ctx, characterID, luck, tries*luckCount)
		if !ok {
			return nil, nil
		}
		answer["lnum"] = luckLeft.StackCount
	}
	won := 0
	for range tries {
		if rand.Intn(100) < rate {
			won++
		}
	}
	h.logger.Info("feather upgrade", zap.Int64("character_id", characterID), zap.Int("template_id", int(tpl.ID)), zap.Int("tries", tries), zap.Int("won", won))
	answer["flag"] = won > 0 && h.giveFeather(ctx, characterID, int(tpl.NextJewelTid), won, bound)
	answer["finalNum"] = won
	return answer, nil
}

func (h *Handler) FeatherMix(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 4 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	characterID, n, err := wingCaller(ctx, args[2:], 2)
	if err != nil {
		return nil, err
	}
	refuse := func(code int) (interface{}, error) {
		return map[string]interface{}{"f": false, "fid": code}, nil
	}
	formulaRef, ok := featherRef(args[0])
	refs, okRefs := args[1].(map[string]interface{})
	if list, isList := args[1].([]interface{}); isList {
		refs, okRefs = map[string]interface{}{}, true
		for index, ref := range list {
			refs[strconv.Itoa(index)] = ref
		}
	}
	if !ok || !okRefs {
		return refuse(featherWrongMaterials)
	}
	formula := h.featherItem(ctx, characterID, formulaRef)
	if formula == nil || !appitem.IsFeatherFormula(h.gameData.GetItem(formula.TemplateID)) {
		return refuse(featherWrongMaterials)
	}
	tpl := h.gameData.GetItem(formula.TemplateID)
	product := h.gameData.GetItem(int(tpl.NextJewelTid))
	used := []*domainitem.Item{formula}
	bound := formula.IsBound
	for index, want := range []int{int(tpl.I1), int(tpl.I2)} {
		ref, ok := featherRef(refs[strconv.Itoa(index+1)])
		if !ok {
			return refuse(featherWrongMaterials)
		}
		it := h.featherItem(ctx, characterID, ref)
		if it == nil || it.TemplateID != want || want <= 0 {
			return refuse(featherWrongMaterials)
		}
		used, bound = append(used, it), bound || it.IsBound
	}
	luckCount := max(0, int(n[1]))
	luck, okLuck := h.luckItem(ctx, characterID, n[0], appitem.FeatherMixLuckID, luckCount)
	if !okLuck {
		return refuse(featherWrongLuck)
	}
	if product == nil || luckCount > appitem.FeatherMixLuckLimit(product) {
		return refuse(featherWrongMaterials)
	}
	rate, ok := appitem.FeatherMixRate(product, luckCount)
	if !ok || !h.bagHasRoom(ctx, characterID) {
		return nil, nil
	}
	left := make([]int, len(used))
	for index, it := range used {
		rest, ok := h.takeStack(ctx, characterID, it, 1)
		if !ok {
			return nil, nil
		}
		left[index] = rest.StackCount
	}
	answer := map[string]interface{}{"fid": float64(formulaRef.idx), "fnum": left[0], "i": map[string]interface{}{
		"1": map[string]interface{}{"id": float64(used[1].ID), "num": left[1]},
		"2": map[string]interface{}{"id": float64(used[2].ID), "num": left[2]},
	}}
	if luck != nil {
		rest, ok := h.takeStack(ctx, characterID, luck, luckCount)
		if !ok {
			return nil, nil
		}
		answer["lid"], answer["lnum"], bound = float64(luck.ID), rest.StackCount, bound || luck.IsBound
	}
	won := rand.Intn(100) < rate
	h.logger.Info("feather mix", zap.Int64("character_id", characterID), zap.Int("template_id", int(product.ID)), zap.Int("rate", rate), zap.Bool("won", won))
	answer["f"] = won && h.giveFeather(ctx, characterID, int(product.ID), 1, bound)
	return answer, nil
}
