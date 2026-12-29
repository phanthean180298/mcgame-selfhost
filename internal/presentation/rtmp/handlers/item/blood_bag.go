// Buying a blood bag reserve for gold. Healing no longer takes from it, see free_heal.go.
package item

import (
	"strconv"

	"mcgame-server/internal/application/bloodbag"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

func (h *Handler) SetBloodBag(service *bloodbag.Service) {
	h.bloodBag = service
}

func (h *Handler) BuyBloodBag(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}
	order, _ := lastArg(args, 0).(map[string]interface{})
	slot, okSlot := parseFlexibleInt64(order["bt"])
	amount, okAmount := parseFlexibleInt64(order["bn"])
	if h.bloodBag == nil || !okSlot || !okAmount {
		return nil, pkgerrors.ErrInvalidArgs
	}
	if err := h.bloodBag.Check(ctx.Context, characterID, int(slot), amount); err != nil {
		return nil, pkgerrors.ErrInvalidInput
	}
	char, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil {
		return nil, err
	}
	price := bloodbag.Price(amount)
	if !charHasGold(char, price) {
		_ = ctx.Connection.SendCallback("onSystemMidMsgOrNote", "Không đủ vàng.")
		return nil, nil
	}
	charDeductGold(char, price)
	if err := h.charService.Update(ctx.Context, char); err != nil {
		return nil, err
	}
	reserve, err := h.bloodBag.Add(ctx.Context, characterID, int(slot), amount)
	if err != nil {
		charDeductGold(char, -price)
		refundErr := h.charService.Update(ctx.Context, char)
		h.logger.Error("blood bag not filled, gold given back", zap.Int64("character_id", characterID), zap.Int64("gold", price), zap.Error(err), zap.NamedError("refund_error", refundErr))
		return nil, pkgerrors.ErrSystemError
	}
	update := charGoldUpdatePayload(char)
	update["ep"] = reserve.Text()
	_ = ctx.Connection.SendCallback("onUPP", update)
	return nil, nil
}
