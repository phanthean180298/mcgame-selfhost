// Selling a bag item. The client sends the item id and, for a valuable item, the hashed second password.
package shop

import (
	"errors"
	"strconv"

	appshop "mcgame-server/internal/application/shop"
	"mcgame-server/internal/infrastructure/rtmp"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const saleRefused = "Không bán được vật phẩm này."

func (h *Handler) SellItem(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	itemID := int64(parseIntVal(args[0]))
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}
	secret := ""
	if len(args) > 1 {
		secret, _ = args[1].(string)
	}
	if secret != "" {
		if err := rtmputils.VerifySecondaryPassword(ctx.Context, h.accountRepo, ctx.AccountID, secret); err != nil {
			_ = rtmputils.NotifySecondaryPasswordFailure(ctx.Connection)
			return false, nil
		}
		_ = rtmputils.CacheSecondaryPassword(ctx.Connection, secret)
	}

	sold, err := h.shopService.SellItem(ctx.Context, characterID, itemID, secret != "")
	if err != nil {
		h.logger.Info("Sale refused", zap.Int64("character_id", characterID), zap.Int64("item_id", itemID), zap.Error(err))
		message := saleRefused
		if errors.Is(err, appshop.ErrNotSellable) || errors.Is(err, appshop.ErrValuableItem) {
			message = err.Error()
		}
		_ = ctx.Connection.SendCallback("onRedMsg", message)
		return false, nil
	}
	h.logger.Info("Item sold", zap.Int64("character_id", characterID), zap.Int64("item_id", itemID), zap.Int64("paid", sold.Paid), zap.Bool("bound", sold.Bound))

	_ = ctx.Connection.SendCallback("onDelCharactorSlot", float64(sold.ItemID), sold.SlotID)
	currency, balance := "money", sold.NewMoney
	if sold.Bound {
		currency, balance = "moneyBind", sold.NewMoneyBind
	}
	_ = ctx.Connection.SendCallback("onAddMoney", float64(characterID), currency, float64(sold.Paid), float64(balance))
	h.checkQuestUpdates(ctx, characterID)
	return true, nil
}
