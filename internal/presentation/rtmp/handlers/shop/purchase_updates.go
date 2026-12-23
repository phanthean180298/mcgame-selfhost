// Open-sourced by BaoLT

// Shop purchase slot update helpers.
package shop

import (
	appshop "mcgame-server/internal/application/shop"
	"mcgame-server/internal/infrastructure/rtmp"
)

func sendPurchaseSlotUpdates(ctx *rtmp.RPCContext, res *appshop.BuyResult) {
	if res == nil {
		return
	}

	if len(res.AddedItemDTOs) > 0 {
		for _, itemDTO := range res.AddedItemDTOs {
			_ = ctx.Connection.SendCallback("onAddCharactorSlot", itemDTO)
		}
		return
	}

	if len(res.AddedItemDTO) == 0 {
		return
	}

	_ = ctx.Connection.SendCallback("onAddCharactorSlot", res.AddedItemDTO)
}

func spentBalances(res *appshop.BuyResult) map[string]interface{} {
	balances := make(map[string]interface{}, len(res.PointBalances)+1)
	for key, left := range res.PointBalances {
		balances[key] = left
	}
	if res.CurrencyLabel == "" {
		balances[getCurrencyKey(res.CurrencyType)] = res.NewMoney
	}
	return balances
}

func spentCurrencyName(res *appshop.BuyResult) string {
	if res.CurrencyLabel != "" {
		return res.CurrencyLabel
	}
	return getCurrencyName(res.CurrencyType)
}
