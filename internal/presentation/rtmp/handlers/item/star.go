// Open-sourced by BaoLT

// Equipment star upgrade handlers (starOne, starAll, getStarNum).
// Thăng Tinh Thạch (template 5) raises the star from 0 to 10, for the player's gear and for pet gear.
// Gear already at the wanted star is still answered, or the client leaves its star buttons grey.
// The rate is the one of the star aimed at, as the client shows it. A bound stone binds the gear.
package item

import (
	"math/rand"
	"strconv"

	appitem "mcgame-server/internal/application/item"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	starStoneItemTID = 5
	starReached      = "Trang bị đã đạt mức sao này, không tốn Thăng Tinh Thạch."
)

func (h *Handler) GetStarNum(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 1 {
		return 0, nil
	}

	equipmentID, ok := parseFlexibleInt64(args[0])
	if !ok {
		return 0, nil
	}

	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return 0, nil
	}

	equipment, err := h.itemService.GetItemByID(ctx.Context, characterID, equipmentID)
	if err != nil || equipment == nil {
		return 0, nil
	}

	return equipment.StarLevel, nil
}

func (h *Handler) StarOne(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, n, err := wingCaller(ctx, args, 3)
	if err != nil {
		return nil, err
	}
	return h.raiseStar(ctx, characterID, n[1], n[2], int(n[0]), 0)
}

func (h *Handler) StarAll(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, n, err := wingCaller(ctx, args, 4)
	if err != nil {
		return nil, err
	}
	if n[2] < 1 || n[2] > appitem.StarMax {
		return nil, pkgerrors.ErrInvalidArgs
	}
	return h.raiseStar(ctx, characterID, n[1], n[3], int(n[0]), int(n[2]))
}

func (h *Handler) starGear(ctx *rtmp.RPCContext, characterID, itemID int64) *domainitem.Item {
	it, err := h.itemService.GetItemByID(ctx.Context, characterID, itemID)
	if err != nil || it == nil || !it.IsEquipment() {
		return nil
	}
	tpl := h.itemService.GetEquipmentTemplate(it.TemplateID)
	if tpl == nil || (!panelGearKinds[int(tpl.Kind)] && int(tpl.Kind) != petGearKind) {
		return nil
	}
	if !isGearPlace(it) && it.SlotType != domainitem.SlotTypePetEquipped {
		return nil
	}
	return it
}

func (h *Handler) raiseStar(ctx *rtmp.RPCContext, characterID, gearID, stoneID int64, stones, target int) (interface{}, error) {
	if stones < 1 || stones > wingStarMaxStones {
		return nil, pkgerrors.ErrInvalidArgs
	}
	gear := h.starGear(ctx, characterID, gearID)
	stone := h.featherItem(ctx, characterID, craftMaterialRef{idx: stoneID})
	if gear == nil || stone == nil || stone.TemplateID != starStoneItemTID {
		return nil, nil
	}
	if gear.StarLevel >= appitem.StarMax || (target > 0 && gear.StarLevel >= target) {
		_ = ctx.Connection.SendCallback("onSystemMidMsgOrNote", starReached)
		return starAnswer(gearID, stoneID, stone.StackCount, gear.StarLevel, false), nil
	}
	lucky, bound := h.hasStarLuck(ctx, characterID), stone.IsBound
	star, used, won := gear.StarLevel, 0, false
	for used+stones <= stone.StackCount && star < appitem.StarMax {
		used += stones
		won = rand.Intn(100) < appitem.StarRate(star, stones, lucky)
		star = appitem.StarAfterTry(star, won)
		if star >= target || (!won && star == 0) {
			break
		}
	}
	if used == 0 {
		return nil, nil
	}
	left, ok := h.takeStack(ctx, characterID, stone, used)
	if !ok {
		return nil, nil
	}
	if star != gear.StarLevel || (bound && !gear.IsBound) {
		changed := copyWing(gear)
		changed.StarLevel, changed.IsBound = star, gear.IsBound || bound
		changed.Properties["upgradeNum"] = star
		if _, ok := h.storeGear(ctx, characterID, changed); !ok {
			return nil, nil
		}
	}
	h.logger.Info("equipment star", zap.Int64("character_id", characterID), zap.Int64("equipment_id", gearID),
		zap.Int("old_star", gear.StarLevel), zap.Int("star", star), zap.Int("used", used), zap.Bool("lucky", lucky))
	return starAnswer(gearID, stoneID, left.StackCount, star, won), nil
}

func starAnswer(gearID, stoneID int64, stonesLeft, star int, won bool) map[string]interface{} {
	return map[string]interface{}{
		"equSlotId": float64(gearID), "starSlotId": float64(stoneID), "num": float64(stonesLeft), "starNum": star, "flag": won,
	}
}
