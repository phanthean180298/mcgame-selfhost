// Calls of our own web client, not of the original: "bagsToOpen" (item id) tells how many bags of the kind of this one
// can be opened with one call, 1 when it has to be opened alone. "openBags" (item id, count) opens them and answers
// with how many were opened. When it stops early the note says why.
package item

import (
	"math"
	"strconv"

	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const noteStopped = " Dừng lại: "

func wholeNumber(args []interface{}, at int) (int64, bool) {
	if at >= len(args) {
		return 0, false
	}
	value, ok := args[at].(float64)
	if !ok || value != math.Trunc(value) || math.Abs(value) > math.MaxInt32*1024.0 {
		return 0, false
	}
	return int64(value), true
}

func (h *Handler) BagsToOpen(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	charID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}
	itemID, ok := wholeNumber(args, 0)
	if !ok {
		return nil, pkgerrors.ErrInvalidArgs
	}
	most, err := h.itemService.BagsToOpen(ctx.Context, charID, itemID)
	if err != nil {
		return rtmp.ErrorToResponse(err), nil
	}
	return most, nil
}

func (h *Handler) OpenBags(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	charID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}
	itemID, hasItem := wholeNumber(args, 0)
	count, hasCount := wholeNumber(args, 1)
	if !hasItem || !hasCount {
		return nil, pkgerrors.ErrInvalidArgs
	}
	char, err := h.charService.GetByID(ctx.Context, charID)
	if err != nil {
		return rtmp.ErrorToResponse(err), nil
	}
	opened, err := h.itemService.OpenBags(ctx.Context, char, itemID, int(count))
	if err != nil {
		if h.noticeCannotUse(ctx, err, 0) {
			return 0, nil
		}
		return rtmp.ErrorToResponse(err), nil
	}
	if err := h.charService.Update(ctx.Context, char); err != nil {
		h.logger.Error("character not saved after opening bags", zap.Int64("character_id", charID), zap.Error(err))
	}
	for _, change := range opened.Changes {
		if change.Deleted {
			_ = ctx.Connection.SendCallback("onDelCharactorSlot", float64(change.Item.ID), float64(change.Item.CalculateSID()))
		} else {
			_ = ctx.Connection.SendCallback("onAddCharactorSlot", h.itemDTO(change.Item))
		}
	}
	if opened.Stopped != nil {
		reason := cannotUseNote(opened.Stopped, 0)
		if reason == "" {
			reason = "chưa mở thêm được."
		}
		words, _ := opened.Result["message"].(string)
		opened.Result["message"] = words + noteStopped + reason
	}
	h.sendEffectCallbacks(ctx, opened.Result, char)
	return opened.Count, nil
}
