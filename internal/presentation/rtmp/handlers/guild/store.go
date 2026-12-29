// The guild store: giving materials and money, moving stacks, throwing them away. Materials of level 4 and better turn
// into general or rare building material by their colour, as the donation window of the original counts it.
// Giving materials was closed by the owner on 25 December 2026. The row feature_guild_material_enabled of public.game_tuning opens it.
package guild

import (
	"context"
	"math"

	domainguild "mcgame-server/internal/domain/guild"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	materialFeature  = "guild_material"
	itemKindMaterial = 6
	leastGivenColor  = 2
	giftShare        = 8
	generalPoints    = 50
	rarePoints       = 100
	specialPoints    = 100
	pointsDonated    = 1
	pointsNormal     = 2
	guildMoney       = 3
	guildExperience  = 4
)

var (
	materialOf = map[int]int{
		16: domainguild.MaterialGeneral, 7: domainguild.MaterialGeneral, 18: domainguild.MaterialGeneral,
		22: domainguild.MaterialGeneral, 25: domainguild.MaterialGeneral, 27: domainguild.MaterialGeneral,
		24: domainguild.MaterialRare, 21: domainguild.MaterialRare, 23: domainguild.MaterialRare,
		26: domainguild.MaterialRare, 28: domainguild.MaterialRare,
	}
	errNoMaterial    = pkgerrors.Refusal("Chỉ có thể quyên góp nguyên liệu và vật liệu bang hội đặc biệt")
	errPoorMaterial  = pkgerrors.Refusal("Không thể quyên góp nguyên liệu cấp 3 trở xuống")
	errMaterialCount = pkgerrors.Refusal("Vui lòng kiểm tra vật liệu và số lượng")
	errMaterialShut  = pkgerrors.Refusal("Góp nguyên liệu vào kho bang đang tạm đóng")
	errStoreRight    = pkgerrors.Refusal("Bạn không có quyền quản lý kho bang hội.")
)

func materialGift(templateID, kind, color, count int) (domainguild.MaterialGift, error) {
	if count <= 0 {
		return domainguild.MaterialGift{}, errMaterialCount
	}
	if templateID == domainguild.MaterialSpecial {
		return domainguild.MaterialGift{TemplateID: templateID, ItemCount: count, Count: count, Points: int64(count) * specialPoints}, nil
	}
	material, isKnown := materialOf[templateID]
	if !isKnown || kind != itemKindMaterial {
		return domainguild.MaterialGift{}, errNoMaterial
	}
	if color < leastGivenColor {
		return domainguild.MaterialGift{}, errPoorMaterial
	}
	worth, points := int64(count)*int64(math.Pow(float64(color), 5)), int64(generalPoints)
	if material == domainguild.MaterialRare {
		points = rarePoints
	}
	return domainguild.MaterialGift{TemplateID: material, ItemCount: count, Count: int(worth / giftShare), Points: worth * points / giftShare}, nil
}

func (h *Handler) takesMaterials() bool {
	return h.isEnabled != nil && h.isEnabled(materialFeature)
}

func (h *Handler) ContribMaterial(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if !h.takesMaterials() {
		return h.refuse(ctx, errMaterialShut)
	}
	args = trimResponderArg(args)
	guildItem, characterID, err := h.ownGuild(ctx)
	if err != nil {
		return h.refuse(ctx, err)
	}
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	request, ok := args[0].(map[string]interface{})
	if !ok || h.itemService == nil {
		return nil, pkgerrors.ErrInvalidInput
	}
	itemID, idErr := amountOf(request["slotId"])
	count, countErr := amountOf(request["num"])
	if idErr != nil || countErr != nil {
		return h.refuse(ctx, errMaterialCount)
	}
	thing, err := h.itemService.GetItemByID(ctx.Context, characterID, itemID)
	if err != nil || thing == nil {
		return h.refuse(ctx, errMaterialCount)
	}
	template := h.itemService.GetItemTemplate(thing.TemplateID)
	if template == nil {
		return nil, pkgerrors.ErrNotFound
	}
	gift, err := materialGift(thing.TemplateID, int(template.Kind), thing.ColorCode, int(count))
	if err != nil {
		return h.refuse(ctx, err)
	}
	gift.ItemID = itemID
	taken, stored, err := h.guildService.DonateMaterial(ctx.Context, guildItem.ID, characterID, gift)
	if err != nil {
		return h.refuse(ctx, err)
	}
	if taken.Left == nil {
		_ = ctx.Connection.SendCallback("onDelCharactorSlot", float64(taken.Item.ID), taken.Item.CalculateSID())
	} else {
		_ = ctx.Connection.SendCallback("onAddCharactorSlot", taken.Left.ToDTO())
	}
	h.tellPoints(ctx, guildItem, characterID, pointsDonated, gift.Points)
	for _, slot := range stored {
		h.broadcastGuild(guildItem, "onAddGuildSlot", slot.ToDTO())
	}
	return 1, nil
}

func (h *Handler) ContribMoney(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	args = trimResponderArg(args)
	guildItem, characterID, err := h.ownGuild(ctx)
	if err != nil {
		return h.refuse(ctx, err)
	}
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	request, ok := args[0].(map[string]interface{})
	if !ok {
		return nil, pkgerrors.ErrInvalidInput
	}
	given, err := donationOf(request)
	if err != nil {
		return nil, err
	}
	gift := domainguild.MoneyGift{Money: given.silver, Gold: given.gold, Funds: given.guildFunds(), Points: given.points()}
	taken, err := h.guildService.DonateMoney(ctx.Context, guildItem.ID, characterID, gift)
	if err != nil {
		return h.refuse(ctx, err)
	}
	if gift.Money > 0 {
		_ = ctx.Connection.SendCallback("onMinusMoney", characterID, "money", gift.Money, taken.Money)
	}
	if gift.Gold > 0 {
		_ = ctx.Connection.SendCallback("onMinusMoney", characterID, "gold", gift.Gold, taken.Gold)
	}
	h.broadcastGuild(guildItem, "onUpdateGuildNumProp", map[string]interface{}{"type": guildMoney, "num": gift.Funds})
	h.tellPoints(ctx, guildItem, characterID, pointsDonated, gift.Points)
	return map[string]interface{}{"ok": true}, nil
}

func (h *Handler) MoveGuildItem(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	args = trimResponderArg(args)
	guildItem, characterID, err := h.ownGuild(ctx)
	if err != nil {
		return h.refuse(ctx, err)
	}
	if len(args) < 2 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	from, fromErr := parseIntArg(args[0])
	to, toErr := parseIntArg(args[1])
	if fromErr != nil || toErr != nil {
		return nil, pkgerrors.ErrInvalidInput
	}
	if from == to {
		return map[string]interface{}{"ok": true}, nil
	}
	allowed, err := h.guildService.MayManageStore(ctx.Context, guildItem.ID, memberOf(guildItem, characterID))
	if err != nil {
		return nil, err
	}
	if !allowed {
		return h.refuse(ctx, errStoreRight)
	}
	move, err := h.guildService.MoveMaterial(ctx.Context, guildItem.ID, from-domainguild.StoreFirstSID, to-domainguild.StoreFirstSID)
	if err != nil {
		return h.refuse(ctx, err)
	}
	news := map[string]interface{}{"sSid": from, "tSid": to, "sId": move.FromID}
	switch move.Step {
	case domainguild.StepMoved:
		h.broadcastGuild(guildItem, "onMoveGuildItem", news)
	case domainguild.StepJoined:
		news["tId"], news["tStackNum"] = move.ToID, move.ToCount
		h.broadcastGuild(guildItem, "onStackGuildItemInto", news)
	case domainguild.StepFilled:
		news["tId"], news["tStackNum"], news["sStackNum"] = move.ToID, move.ToCount, move.FromCount
		h.broadcastGuild(guildItem, "onStackGuildItem", news)
	}
	return map[string]interface{}{"ok": true}, nil
}

func (h *Handler) DropGuildItem(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	guildItem, characterID, slotID, err := h.buildingCall(ctx, args)
	if err != nil {
		return h.refuse(ctx, err)
	}
	drop, err := h.guildService.DropMaterial(ctx.Context, guildItem.ID, characterID, slotID)
	if err != nil {
		return h.refuse(ctx, err)
	}
	h.broadcastGuild(guildItem, "onDelGuildSlot", float64(slotID), drop.SlotIndex+domainguild.StoreFirstSID)
	h.broadcastGuild(guildItem, "onDelGuildItem", map[string]interface{}{"tid": drop.TemplateID, "num": drop.StackCount})
	return map[string]interface{}{"ok": true}, nil
}

func (h *Handler) tellStoreChanges(ctx *rtmp.RPCContext, guildItem *domainguild.Guild, before []*domainguild.GuildWarehouseSlot) {
	after, err := h.guildService.StoreSlots(ctx.Context, guildItem.ID)
	if err != nil {
		h.logger.Warn("guild store changes not told", zap.Int64("guild_id", guildItem.ID), zap.Error(err))
		return
	}
	left := make(map[int64]int, len(after))
	for _, slot := range after {
		left[slot.ID] = slot.StackCount
	}
	for _, slot := range before {
		count, isThere := left[slot.ID]
		sid := slot.SlotIndex + domainguild.StoreFirstSID
		switch {
		case !isThere:
			h.broadcastGuild(guildItem, "onDelGuildSlot", float64(slot.ID), sid)
		case count != slot.StackCount:
			h.broadcastGuild(guildItem, "onUpGuildSlotStackNum", map[string]interface{}{"id": slot.ID, "sid": sid, "value": count})
		}
	}
}

func (h *Handler) tellPoints(ctx *rtmp.RPCContext, guildItem *domainguild.Guild, characterID int64, kind int, points int64) {
	if points <= 0 {
		return
	}
	name := ""
	if member := memberOf(guildItem, characterID); member != nil {
		name = member.CharacterName
	}
	h.broadcastGuild(guildItem, "onUpdatePerNumProp", map[string]interface{}{"name": name, "type": kind, "cid": characterID, "num": points})
	h.sendContributionState(characterID, "")
}

func (h *Handler) tellIncome(ctx context.Context, guildID, characterID int64, income domainguild.Income) {
	name := ""
	if member, err := h.charService.GetByID(ctx, characterID); err == nil && member != nil {
		name = member.Name
	}
	if income.Contribution > 0 {
		h.sendToCharacter(characterID, "onUpdatePerNumProp", map[string]interface{}{"name": name, "type": pointsNormal, "cid": characterID, "num": income.Contribution})
		h.sendContributionState(characterID, "")
	}
	for _, news := range []struct {
		kind   int
		amount int64
	}{{guildMoney, income.Funds}, {guildExperience, income.Experience}} {
		if news.amount > 0 {
			h.sendToCharacter(characterID, "onUpdateGuildNumProp", map[string]interface{}{"type": news.kind, "num": news.amount})
		}
	}
	h.logger.Debug("Guild income told", zap.Int64("guild_id", guildID), zap.Int64("character_id", characterID))
}
