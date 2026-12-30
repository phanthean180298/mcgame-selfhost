// Taking all gems out of one piece of gear at once. Phan asked for it on 30 Dec 2026; the original has only one gem at a time.
// Price, places and result are those of JewelDel for each gem. Gold and bag room are checked for all gems before anything is changed.
// A gem the bag refuses after that goes back into its hole and its price is given back.
package item

import (
	"strconv"

	appitem "mcgame-server/internal/application/item"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	jewelRefusedGold = "gold"
	jewelRefusedBag  = "bag"
)

type heldGem struct {
	slot, templateID int
	cost             int64
}

func jewelDelAllAnswer(count int, refused string) map[string]interface{} {
	return map[string]interface{}{"flag": count > 0, "num": count, "refused": refused}
}

func (h *Handler) heldGems(gear *domainitem.Item) ([]heldGem, bool) {
	var gems []heldGem
	for slot := 1; slot <= appitem.MaxHoles; slot++ {
		templateID := appitem.GetHoleGemTemplateID(gear.Properties, slot)
		if templateID <= 0 {
			continue
		}
		template := h.gameData.GetItem(templateID)
		if template == nil {
			return nil, false
		}
		gems = append(gems, heldGem{slot, templateID, int64(float64(template.Gold) * jewelRemovalCostRate)})
	}
	return gems, len(gems) > 0
}

func (h *Handler) JewelDelAll(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	gearID, ok := parseFlexibleInt64(args[0])
	if !ok {
		return nil, pkgerrors.ErrInvalidArgs
	}
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}
	gear, err := h.itemService.GetItemByID(ctx.Context, characterID, gearID)
	if err != nil || gear == nil || !gear.IsEquipment() || !isGearPlace(gear) || h.itemService.IsWing(gear) {
		return jewelDelAllAnswer(0, ""), nil
	}
	gems, ok := h.heldGems(gear)
	if !ok {
		return jewelDelAllAnswer(0, ""), nil
	}

	total := int64(0)
	arriving := make([]appitem.BagGrant, 0, len(gems))
	changed := copyWing(gear)
	for _, gem := range gems {
		total += gem.cost
		arriving = append(arriving, appitem.BagGrant{TemplateID: gem.templateID, ItemType: domainitem.ItemTypeMaterial, Count: 1, IsBound: gear.IsBound})
		changed.Properties["t"+strconv.Itoa(gem.slot)] = 0
	}
	if err := h.itemService.EnsureBagRoomForAll(ctx.Context, characterID, nil, arriving); err != nil {
		return jewelDelAllAnswer(0, jewelRefusedBag), nil
	}
	if total > 0 && !h.payGold(ctx, characterID, total) {
		return jewelDelAllAnswer(0, jewelRefusedGold), nil
	}
	saved, ok := h.storeGear(ctx, characterID, changed)
	if !ok {
		h.returnGold(ctx, characterID, total)
		return jewelDelAllAnswer(0, ""), nil
	}
	count := h.giveGems(ctx, characterID, saved, gems)
	h.checkBagCapacityWarning(ctx, characterID)
	return jewelDelAllAnswer(count, ""), nil
}

func (h *Handler) giveGems(ctx *rtmp.RPCContext, characterID int64, gear *domainitem.Item, gems []heldGem) int {
	restored, refund, given := copyWing(gear), int64(0), 0
	for _, gem := range gems {
		if h.giveFeather(ctx, characterID, gem.templateID, 1, gear.IsBound) {
			given++
			continue
		}
		restored.Properties["t"+strconv.Itoa(gem.slot)] = gem.templateID
		refund += gem.cost
	}
	if given == len(gems) {
		return given
	}
	if _, ok := h.storeGear(ctx, characterID, restored); !ok {
		h.logger.Error("gems not put back", zap.Int64("character_id", characterID), zap.Int64("item_id", gear.ID), zap.Any("gems", gems))
	}
	h.returnGold(ctx, characterID, refund)
	return given
}

func (h *Handler) returnGold(ctx *rtmp.RPCContext, characterID, amount int64) {
	if amount <= 0 {
		return
	}
	char, err := h.charService.GetByID(ctx.Context, characterID)
	if err == nil && char != nil {
		charDeductGold(char, -amount)
		err = h.charService.Update(ctx.Context, char)
	}
	if err != nil || char == nil {
		h.logger.Error("gold not given back", zap.Int64("character_id", characterID), zap.Int64("amount", amount), zap.Error(err))
		return
	}
	_ = ctx.Connection.SendCallback("onUPP", charGoldUpdatePayload(char))
}
