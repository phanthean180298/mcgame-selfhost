// Point shops: updateLimit tells how much of each limited good the player took, exchangeItem(credit, amount)
// takes one and answers the counts of the same kind of limit again. A refusal is a red note without an answer.
package shop

import (
	"strconv"

	appshop "mcgame-server/internal/application/shop"
	"mcgame-server/internal/infrastructure/rtmp"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"

	"go.uber.org/zap"
)

func (h *Handler) ExchangeItem(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 2 {
		return nil, nil
	}
	characterID, _ := strconv.ParseInt(ctx.CharacterID, 10, 64)
	creditID, amount := parseIntVal(args[0]), parseIntVal(args[1])
	result, err := h.shopService.ExchangeItem(ctx.Context, characterID, creditID, amount)
	if err != nil {
		h.logger.Warn("ExchangeItem refused", zap.Int64("character_id", characterID), zap.Int("credit_id", creditID), zap.Int("amount", amount), zap.Error(err))
		return nil, ctx.Connection.SendCallback("onRedMsg", rtmputils.PurchaseRefusal(err))
	}
	_ = ctx.Connection.SendCallback("onAddItem", result.Notice)
	for _, item := range result.Items {
		_ = ctx.Connection.SendCallback("onAddCharactorSlot", item)
	}
	_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{result.PointKey: result.Points})
	h.checkQuestUpdates(ctx, characterID)

	limits, err := h.shopService.GetUpdateLimit(ctx.Context, characterID)
	if err != nil {
		h.logger.Error("Limits not read after an exchange", zap.Int64("character_id", characterID), zap.Error(err))
		return map[string]interface{}{}, nil
	}
	return countsOf(limits.Of(result.LimitType)), nil
}

func (h *Handler) UpdateLimit(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	characterID, _ := strconv.ParseInt(ctx.CharacterID, 10, 64)
	limits, err := h.shopService.GetUpdateLimit(ctx.Context, characterID)
	if err != nil {
		return nil, err
	}
	return map[string]interface{}{
		"dayDict": countsOf(limits.Of(appshop.LimitDay)), "weekDict": countsOf(limits.Of(appshop.LimitWeek)),
		"monthDict": countsOf(limits.Of(appshop.LimitMonth)), "totalDict": countsOf(limits.Of(appshop.LimitEver)),
	}, nil
}

func countsOf(used map[string]int) map[string]interface{} {
	counts := make(map[string]interface{}, len(used))
	for id, count := range used {
		counts[id] = count
	}
	return counts
}
