// shopPrices(shop) or shopPrices([slot, ...]): what the goods cost right now and which are off sale.
// The answer is {goods: {"<slot>": [[kind, amount], ...]}, closed: [slot, ...]}. A purchase may carry
// such a price list as its third argument (third entry of a line in the cart); it is then refused when the
// price has changed. Anything else in that place, as older clients may send, is not a price.
package shop

import (
	"math"
	"strconv"

	appshop "mcgame-server/internal/application/shop"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"
)

const maxPricedSlots = 500

var unreadablePrice = []appshop.Price{{}}

func (h *Handler) LivePrices(_ *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	slots, isList := args[0].([]interface{})
	if !isList {
		return toLivePrices(h.shopService.LivePricesOf(parseIntVal(args[0]))), nil
	}
	if len(slots) > maxPricedSlots {
		return nil, pkgerrors.ErrInvalidArgs
	}
	ids := make([]int, 0, len(slots))
	for _, slot := range slots {
		ids = append(ids, parseIntVal(slot))
	}
	return toLivePrices(h.shopService.LivePrices(ids)), nil
}

func toLivePrices(found appshop.LivePrices) map[string]interface{} {
	goods := make(map[string]interface{}, len(found.Goods))
	for id, prices := range found.Goods {
		list := make([]interface{}, 0, len(prices))
		for _, price := range prices {
			list = append(list, []interface{}{float64(price.Kind), float64(price.Amount)})
		}
		goods[strconv.FormatInt(id, 10)] = list
	}
	closed := make([]interface{}, 0, len(found.Closed))
	for _, id := range found.Closed {
		closed = append(closed, float64(id))
	}
	return map[string]interface{}{"goods": goods, "closed": closed}
}

func shownPrice(args []interface{}, at int) []appshop.Price {
	if len(args) <= at {
		return nil
	}
	list, isList := args[at].([]interface{})
	if !isList {
		return nil
	}
	prices := make([]appshop.Price, 0, len(list))
	for _, entry := range list {
		pair, isPair := entry.([]interface{})
		if !isPair || len(pair) != 2 {
			return unreadablePrice
		}
		kind, okKind := pair[0].(float64)
		amount, okAmount := pair[1].(float64)
		if !okKind || !okAmount || math.Trunc(kind) != kind || math.Trunc(amount) != amount {
			return unreadablePrice
		}
		prices = append(prices, appshop.Price{Kind: int(kind), Amount: int64(amount)})
	}
	if len(prices) == 0 {
		return unreadablePrice
	}
	return prices
}
