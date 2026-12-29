// Wing panel calls: holes, stars, new properties, new bound properties and the joining of wings.
// Items and silver are taken before the result is rolled, as the panel tells the player.
package item

import (
	"math/rand"
	"strconv"
	"time"

	appitem "mcgame-server/internal/application/item"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	wingJoinRightID   = 9
	wingJoinRightFrom = 3
	wingStarMaxStones = 5
	wingTooHigh       = "Bạn chưa mặc được cánh có thể nhận được, hãy tháo cánh chính ra trước khi dung hợp."
)

type pendingWing struct {
	wingID int64
	rolled *domainitem.Item
	bind1  int
	bind2  int
}

func wingCaller(ctx *rtmp.RPCContext, args []interface{}, need int) (int64, []int64, error) {
	if len(args) < need {
		return 0, nil, pkgerrors.ErrInvalidArgs
	}
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return 0, nil, pkgerrors.ErrUnauthorized
	}
	numbers := make([]int64, need)
	for i := range numbers {
		value, ok := parseFlexibleInt64(args[i])
		if !ok {
			return 0, nil, pkgerrors.ErrInvalidArgs
		}
		numbers[i] = value
	}
	return characterID, numbers, nil
}

func (h *Handler) carriedWing(ctx *rtmp.RPCContext, characterID, wingID int64) *domainitem.Item {
	it, err := h.itemService.GetItemByID(ctx.Context, characterID, wingID)
	if err != nil || !h.itemService.IsWing(it) || (it.SlotType != domainitem.SlotTypeBag && !it.IsEquipped()) {
		return nil
	}
	return it
}

func (h *Handler) spend(ctx *rtmp.RPCContext, characterID, itemID int64, templateID, count int, silver int64) (*domainitem.Item, bool) {
	it, err := h.itemService.GetItemByID(ctx.Context, characterID, itemID)
	if err != nil || it == nil || it.IsEquipment() || it.TemplateID != templateID || it.StackCount < count || count < 1 || it.SlotType != domainitem.SlotTypeBag {
		return nil, false
	}
	if silver > 0 && !h.paySilver(ctx, characterID, silver) {
		return nil, false
	}
	return h.takeStack(ctx, characterID, it, count)
}

func (h *Handler) takeStack(ctx *rtmp.RPCContext, characterID int64, it *domainitem.Item, count int) (*domainitem.Item, bool) {
	sid := it.CalculateSID()
	left, deleted, err := h.itemService.ConsumeItemStack(ctx.Context, characterID, it.ID, count)
	if err != nil {
		h.logger.Error("wing: item not taken", zap.Int64("character_id", characterID), zap.Int64("item_id", it.ID), zap.Error(err))
		return nil, false
	}
	if deleted {
		_ = ctx.Connection.SendCallback("onDelCharactorSlot", float64(left.ID), float64(sid))
	} else {
		_ = ctx.Connection.SendCallback("onAddCharactorSlot", h.itemDTO(left))
	}
	return left, true
}

func (h *Handler) paySilver(ctx *rtmp.RPCContext, characterID, cost int64) bool {
	char, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil || !charHasMoney(char, cost) {
		return false
	}
	charDeductMoney(char, cost)
	if err := h.charService.Update(ctx.Context, char); err != nil {
		h.logger.Error("wing: silver not taken", zap.Int64("character_id", characterID), zap.Error(err))
		return false
	}
	_ = ctx.Connection.SendCallback("onUPP", charMoneyUpdatePayload(char))
	return true
}

func (h *Handler) storeWing(ctx *rtmp.RPCContext, characterID int64, wing *domainitem.Item) (*domainitem.Item, bool) {
	saved, err := h.itemService.SaveWing(ctx.Context, characterID, wing)
	if err != nil {
		h.logger.Error("wing: change not saved", zap.Int64("character_id", characterID), zap.Int64("wing_id", wing.ID), zap.Error(err))
		return nil, false
	}
	_ = ctx.Connection.SendCallback("onAddCharactorSlot", h.itemDTO(saved))
	if saved.IsEquipped() {
		h.refreshWornGear(ctx, characterID)
	}
	return saved, true
}

func copyWing(wing *domainitem.Item) *domainitem.Item {
	copied := *wing
	copied.Properties = cloneChangePrefixProperties(wing.Properties)
	return &copied
}

func (h *Handler) AddWingHole(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, ids, err := wingCaller(ctx, args, 2)
	if err != nil {
		return nil, err
	}
	fail := map[string]interface{}{"f": false}
	wing := h.carriedWing(ctx, characterID, ids[0])
	if wing == nil || !wing.IsBound {
		return fail, nil
	}
	count, ok := appitem.WingHoleCostFor(wing)
	if !ok {
		return fail, nil
	}
	left, ok := h.spend(ctx, characterID, ids[1], appitem.WingHoleItemID, count, appitem.WingHoleCost)
	if !ok {
		return fail, nil
	}
	changed := copyWing(wing)
	changed.Properties["t"+strconv.Itoa(appitem.GetNextUndrilledSlot(changed.Properties))] = 0
	saved, ok := h.storeWing(ctx, characterID, changed)
	if !ok {
		return fail, nil
	}
	return map[string]interface{}{"f": true, "i": float64(saved.ID), "h": h.itemDTO(saved)["holeNum"], "ii": float64(left.ID), "n": left.StackCount}, nil
}

func (h *Handler) AddWingStar(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, n, err := wingCaller(ctx, args, 4)
	if err != nil {
		return nil, err
	}
	stones, target := int(n[0]), int(n[3])
	wing := h.carriedWing(ctx, characterID, n[1])
	if wing == nil || stones < 1 || stones > wingStarMaxStones || target < 0 || target > appitem.WingStarMax || wing.StarLevel >= appitem.WingStarMax {
		return nil, nil
	}
	material, err := h.itemService.GetItemByID(ctx.Context, characterID, n[2])
	if err != nil || material == nil || material.TemplateID != appitem.WingStarItemID || material.SlotType != domainitem.SlotTypeBag {
		return nil, nil
	}
	star, used, won, lucky := wing.StarLevel, 0, false, h.hasStarLuck(ctx, characterID)
	for used+stones <= material.StackCount && star < appitem.WingStarMax {
		used += stones
		won = rand.Intn(100) < appitem.StarRate(star, stones, lucky)
		star = appitem.StarAfterTry(star, won)
		if target == 0 || star >= target || star == 0 {
			break
		}
	}
	if used == 0 {
		return nil, nil
	}
	left, ok := h.takeStack(ctx, characterID, material, used)
	if !ok {
		return nil, nil
	}
	changed := copyWing(wing)
	changed.StarLevel, changed.IsBound = star, true
	changed.Properties["upgradeNum"] = star
	if _, ok := h.storeWing(ctx, characterID, changed); !ok {
		return nil, nil
	}
	h.logger.Info("wing star", zap.Int64("character_id", characterID), zap.Int64("wing_id", wing.ID), zap.Int("used", used), zap.Int("star", star))
	return map[string]interface{}{"equSlotId": float64(wing.ID), "itemSlotId": float64(left.ID), "num": left.StackCount, "upgradeNum": star, "flag": won}, nil
}

func (h *Handler) WingJoin(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return h.joinWings(ctx, args, appitem.WingJoinRate)
}

func (h *Handler) WingSeniorJoin(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return h.joinWings(ctx, args, appitem.WingSeniorJoinRate)
}

func (h *Handler) joinWings(ctx *rtmp.RPCContext, args []interface{}, rateOf func(*domainitem.Item, []*domainitem.Item) (int, bool)) (interface{}, error) {
	characterID, ids, err := wingCaller(ctx, args, 1)
	if err != nil {
		return nil, err
	}
	if len(args) < 2 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	fail := map[string]interface{}{"f": false}
	main := h.carriedWing(ctx, characterID, ids[0])
	others, ok := h.wingsToJoin(ctx, characterID, ids[0], args[1])
	if main == nil || !ok {
		return fail, nil
	}
	rate, ok := rateOf(main, others)
	if !ok {
		return fail, nil
	}
	for _, wing := range others {
		joined := copyWing(main)
		joined.TemplateID = wing.TemplateID
		if err := h.itemService.CanStayWorn(ctx.Context, characterID, joined); err != nil {
			_ = ctx.Connection.SendCallback("onMidNote", wingTooHigh)
			return fail, nil
		}
	}
	color := appitem.WingColor(main)
	if color >= wingJoinRightFrom {
		rate += h.vipRightValue(ctx, characterID, wingJoinRightID)
	}
	templateID, bound := main.TemplateID, main.IsBound
	if pick := rand.Intn(len(others) + 1); pick > 0 {
		templateID = others[pick-1].TemplateID
	}
	for _, other := range others {
		bound = bound || other.IsBound
		if _, ok := h.takeStack(ctx, characterID, other, other.StackCount); !ok {
			return fail, nil
		}
	}
	won := rand.Intn(100) < rate
	h.logger.Info("wing join", zap.Int64("character_id", characterID), zap.Int64("wing_id", main.ID), zap.Int("color", color), zap.Int("used", len(others)), zap.Int("rate", rate), zap.Bool("won", won))
	if !won {
		return fail, nil
	}
	rolled := h.itemService.RollWing(main, templateID, color+1)
	if rolled == nil {
		return fail, nil
	}
	rolled.IsBound = bound
	appitem.AddNewWingHoles(rolled)
	saved, ok := h.storeWing(ctx, characterID, rolled)
	if !ok {
		return fail, nil
	}
	if saved.IsEquipped() {
		if char, err := h.charService.GetByID(ctx.Context, characterID); err == nil && char != nil {
			h.sendEquipAppearanceCallbacks(ctx, char, saved)
		}
	}
	return map[string]interface{}{"f": true, "e": float64(saved.ID), "i": float64(saved.ID), "sid": float64(saved.CalculateSID()), "n": h.itemDTO(saved)}, nil
}

func (h *Handler) wingsToJoin(ctx *rtmp.RPCContext, characterID, mainID int64, raw interface{}) ([]*domainitem.Item, bool) {
	var refs []interface{}
	switch list := raw.(type) {
	case []interface{}:
		refs = list
	case map[string]interface{}:
		for _, ref := range list {
			refs = append(refs, ref)
		}
	}
	seen := map[int64]bool{mainID: true}
	wings := make([]*domainitem.Item, 0, len(refs))
	for _, ref := range refs {
		id, ok := parseFlexibleInt64(ref)
		if !ok || seen[id] {
			return nil, false
		}
		seen[id] = true
		wing := h.carriedWing(ctx, characterID, id)
		if wing == nil || wing.SlotType != domainitem.SlotTypeBag {
			return nil, false
		}
		if appitem.WingHasFeathers(wing) {
			_ = ctx.Connection.SendCallback("onMidNote", "Hãy bỏ lông vũ khỏi cánh phụ trước khi dung hợp.")
			return nil, false
		}
		wings = append(wings, wing)
	}
	return wings, len(wings) > 0
}

func (h *Handler) vipRightValue(ctx *rtmp.RPCContext, characterID int64, rightID int) int {
	char, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil || char == nil || h.gameData == nil {
		return 0
	}
	right := h.gameData.GetPmRight(rightID)
	if right == nil {
		return 0
	}
	value, _ := parseFlexibleInt64(right.ToDTO()["value"+strconv.Itoa(char.CurrentPMLevel(time.Now()))])
	return int(value)
}
