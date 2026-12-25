// Open-sourced by BaoLT

// Counts the largest purchase paid with gold or bound gold, for the achievement of the rich.
package shop

import (
	appshop "mcgame-server/internal/application/shop"
	"mcgame-server/internal/infrastructure/rtmp"
)

const (
	boundGold = 3
	freeGold  = 4
)

func countSpentGold(ctx *rtmp.RPCContext, bought *appshop.BuyResult) {
	if bought.CurrencyType == boundGold || bought.CurrencyType == freeGold {
		ctx.Count("best.spent", 0, bought.Cost)
	}
}
