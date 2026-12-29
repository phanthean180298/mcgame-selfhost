// Kỳ Linh panel: the first tab rolls three new lines, the second rolls again only the lines that are not locked.
// Stones are taken before the roll. With "auto" the missing stones are paid in gold, six each.
package item

import (
	"errors"

	appitem "mcgame-server/internal/application/item"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

const (
	spiritUnfit   = "Trang bị không phù hợp"
	spiritNoStone = "Không đủ Kỳ Linh Thạch"
	spiritNoGold  = "Không đủ vàng."
)

var errSpiritPrice = errors.New("spirit forge price not paid")

func (h *Handler) registerSpiritForge(dispatcher *rtmp.RPCDispatcher) {
	dispatcher.Register("getQiLingProp", h.showSpirit)
	dispatcher.Register("getChongZhuProp", h.showSpirit)
	dispatcher.Register("updateQiLingProp", h.forgeSpirit)
	dispatcher.Register("updateChongZhu", h.recastSpirit)
}

func (h *Handler) spiritTarget(ctx *rtmp.RPCContext, args []interface{}) (int64, *domainitem.Item, error) {
	characterID, ids, err := wingCaller(ctx, args, 1)
	if err != nil {
		return 0, nil, err
	}
	it, err := h.itemService.GetItemByID(ctx.Context, characterID, ids[0])
	if err != nil || it == nil || !isGearPlace(it) || !h.itemService.CanForgeSpirit(it) {
		_ = ctx.Connection.SendCallback("onMidNote", spiritUnfit)
		return characterID, nil, nil
	}
	return characterID, it, nil
}

func (h *Handler) showSpirit(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	_, it, err := h.spiritTarget(ctx, args)
	if err != nil || it == nil {
		return nil, err
	}
	return appitem.SpiritWire(appitem.SpiritLinesOf(it)), nil
}

func (h *Handler) forgeSpirit(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, it, err := h.spiritTarget(ctx, args)
	if err != nil || it == nil {
		return false, err
	}
	none := [appitem.SpiritLines]bool{}
	lines, err := h.rollSpirit(ctx, characterID, it, none, appitem.SpiritForgeCost, lastArg(args, 1) == "auto")
	if err != nil {
		return false, h.spiritFailure(err)
	}
	return true, ctx.Connection.SendCallback("onQiLingRes", appitem.SpiritWire(lines))
}

func (h *Handler) recastSpirit(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, it, err := h.spiritTarget(ctx, args)
	if err != nil || it == nil {
		return false, err
	}
	locks := [appitem.SpiritLines]bool{}
	for i := range locks {
		locks[i] = lastArg(args, i+1) == "lock"
	}
	price, ok := appitem.SpiritRecastPrice(locks)
	if !ok || appitem.SpiritLinesOf(it) == nil {
		_ = ctx.Connection.SendCallback("onMidNote", spiritUnfit)
		return false, nil
	}
	lines, err := h.rollSpirit(ctx, characterID, it, locks, price, lastArg(args, appitem.SpiritLines+1) == "auto")
	if err != nil {
		return false, h.spiritFailure(err)
	}
	wire := appitem.SpiritWire(lines)
	return true, ctx.Connection.SendCallback("onChongZhuRes", map[string]interface{}{"use": wire, "cz": wire})
}

func (h *Handler) spiritFailure(err error) error {
	if errors.Is(err, errSpiritPrice) {
		return nil
	}
	return err
}

func (h *Handler) rollSpirit(ctx *rtmp.RPCContext, characterID int64, it *domainitem.Item, locks [appitem.SpiritLines]bool, price int, auto bool) ([]appitem.SpiritLine, error) {
	changed := h.itemService.RollSpirit(it, locks)
	if changed == nil {
		return nil, errSpiritPrice
	}
	if err := h.payStones(ctx, characterID, appitem.SpiritStoneID, price, appitem.SpiritStoneGold, spiritNoStone, auto); err != nil {
		return nil, err
	}
	saved, err := h.itemService.SaveSublimation(ctx.Context, characterID, changed)
	if err != nil {
		h.logger.Error("spirit forge paid but not saved", zap.Int64("character_id", characterID), zap.Int64("item_id", it.ID), zap.Int("stones", price), zap.Error(err))
		return nil, err
	}
	_ = ctx.Connection.SendCallback("onAddCharactorSlot", h.itemDTO(saved))
	h.refreshWearer(ctx, characterID, saved)
	return appitem.SpiritLinesOf(saved), nil
}

func (h *Handler) payStones(ctx *rtmp.RPCContext, characterID int64, stoneID, price, goldEach int, refusal string, auto bool) error {
	carried, err := h.itemService.CountCarriedItemsByTemplateID(ctx.Context, characterID, stoneID)
	if err != nil {
		return err
	}
	stones := min(carried, price)
	if missing := price - stones; missing > 0 {
		if !auto {
			_ = ctx.Connection.SendCallback("onMidNote", refusal)
			return errSpiritPrice
		}
		if err := h.paySpiritGold(ctx, characterID, int64(missing*goldEach)); err != nil {
			return err
		}
	}
	if stones == 0 {
		return nil
	}
	changes, err := h.itemService.ConsumeCarriedItemsByTemplateID(ctx.Context, characterID, stoneID, stones)
	if err != nil {
		return err
	}
	h.sendInventoryChanges(ctx, changes)
	return nil
}

func (h *Handler) paySpiritGold(ctx *rtmp.RPCContext, characterID, gold int64) error {
	char, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil {
		return err
	}
	if !charHasGold(char, gold) {
		_ = ctx.Connection.SendCallback("onMidNote", spiritNoGold)
		return errSpiritPrice
	}
	charDeductGold(char, gold)
	if err := h.charService.Update(ctx.Context, char); err != nil {
		return err
	}
	return ctx.Connection.SendCallback("onUPP", charGoldUpdatePayload(char))
}

func (h *Handler) sendInventoryChanges(ctx *rtmp.RPCContext, changes []appitem.InventoryChange) {
	for _, change := range changes {
		if change.Deleted {
			_ = ctx.Connection.SendCallback("onDelCharactorSlot", float64(change.Item.ID), float64(change.Item.CalculateSID()))
			continue
		}
		_ = ctx.Connection.SendCallback("onUpChaSlotStackNum", float64(change.Item.ID), float64(change.Item.StackCount), float64(change.Item.CalculateSID()))
	}
}
