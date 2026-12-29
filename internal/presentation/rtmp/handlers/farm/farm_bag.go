// Moves minerals from the manor store to the bag. The store gives them up first and gets them back
// when the bag has no room, so a mineral is never in both places. Stolen minerals that do not fit in
// the bag wait in the thief's own manor store.
package farm

import (
	"fmt"
	"strconv"
	"strings"

	domainfarm "mcgame-server/internal/domain/farm"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

func (h *Handler) GetFromFarmBag(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := h.farmBagOwner(ctx)
	if err != nil {
		return nil, err
	}
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	slotIndex, ok := FindFirstIntArg(args[:1])
	if !ok || slotIndex < 0 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	_, err = h.moveFarmBagSlot(ctx, characterID, slotIndex)
	return nil, err
}

func (h *Handler) GetFarmBagAll(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := h.farmBagOwner(ctx)
	if err != nil {
		return nil, err
	}
	slots, err := h.magicEstateService.GetAllFarmBagSlots(ctx.Context, characterID)
	if err != nil {
		return nil, err
	}
	for _, slot := range slots {
		moved, err := h.moveFarmBagSlot(ctx, characterID, slot.SlotIndex)
		if err != nil || !moved {
			return nil, err
		}
	}
	return nil, nil
}

func (h *Handler) farmBagOwner(ctx *rtmp.RPCContext) (int64, error) {
	if h.magicEstateService == nil || h.itemService == nil {
		return 0, pkgerrors.ErrSystemError
	}
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return 0, pkgerrors.ErrUnauthorized
	}
	return characterID, nil
}

func (h *Handler) moveFarmBagSlot(ctx *rtmp.RPCContext, characterID int64, slotIndex int) (bool, error) {
	taken, err := h.magicEstateService.TakeFarmBagSlot(ctx.Context, characterID, slotIndex)
	if err != nil || taken == nil {
		return false, err
	}
	added, err := h.itemService.AddItemWithBindAndColor(ctx.Context, characterID, taken.TemplateID, resolveFarmBagItemType(h.itemService, taken.TemplateID), int(taken.Num), false, taken.ColorCode)
	if err != nil {
		_ = ctx.Connection.SendCallback("onSystemSay", "Túi đầy!")
		return false, h.storeInFarmBag(ctx, characterID, taken.TemplateID, int(taken.Num), taken.ColorCode)
	}
	if added != nil {
		_ = ctx.Connection.SendCallback("onAddCharactorSlot", h.itemService.BuildClientItemDTO(added))
	}
	_ = ctx.Connection.SendCallback("onUpFarmBag", map[string]interface{}{strconv.Itoa(slotIndex): nil})
	return true, nil
}

func (h *Handler) giveStolenMineral(ctx *rtmp.RPCContext, characterID int64, templateID, amount int) {
	added, err := h.itemService.AddItem(ctx.Context, characterID, templateID, resolveFarmBagItemType(h.itemService, templateID), amount)
	if err == nil {
		if added != nil {
			_ = ctx.Connection.SendCallback("onAddCharactorSlot", h.itemService.BuildClientItemDTO(added))
		}
		return
	}
	if err := h.storeInFarmBag(ctx, characterID, templateID, amount, 0); err != nil {
		h.logger.Error("Stolen mineral was lost", zap.Int64("character_id", characterID), zap.Int("template_id", templateID), zap.Int("amount", amount), zap.Error(err))
	}
}

func (h *Handler) storeInFarmBag(ctx *rtmp.RPCContext, characterID int64, templateID, amount, colorCode int) error {
	slot, err := h.magicEstateService.PutInFarmBag(ctx.Context, characterID, templateID, amount, colorCode)
	if err != nil {
		return err
	}
	return ctx.Connection.SendCallback("onUpFarmBag", farmBagDelta(slot))
}

func farmBagDelta(slot *domainfarm.MagicEstateBagSlot) map[string]interface{} {
	return map[string]interface{}{
		strconv.Itoa(slot.SlotIndex): map[string]interface{}{
			"c":   slot.ColorCode,
			"tid": strconv.Itoa(slot.TemplateID),
			"num": strconv.FormatInt(slot.Num, 10),
		},
	}
}

func harvestWords(name string, levels [domainfarm.MaterialLevels]int) string {
	parts := make([]string, 0, len(levels))
	for index, count := range levels {
		if count > 0 {
			parts = append(parts, fmt.Sprintf("%d cấp %d", count, index+1))
		}
	}
	return fmt.Sprintf("Nhận %s: %s(Kho lương trang viên)", name, strings.Join(parts, ", "))
}
