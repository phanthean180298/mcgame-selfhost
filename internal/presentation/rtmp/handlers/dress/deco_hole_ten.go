// Ten tries on one decoration hole; stops at the last level or when the decoration silver runs out.
package dress

import (
	"errors"

	appdress "mcgame-server/internal/application/dress"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

const (
	decoTries       = 10
	decoHoles       = 4
	noteNoDecoMoney = "Không đủ Bí Ngân"
)

func (h *Handler) AddDecoHoleLevelTenTimes(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	charID, ok := h.characterID(ctx)
	if !ok || len(args) < 1 || h.decoHoleService == nil {
		return nil, nil
	}
	position, ok := toInt64(args[0])
	if !ok || position < 1 || position > decoHoles {
		return nil, nil
	}
	var state *appdress.DecoHoleState
	var paid appdress.DecoHoleLevelResult
	refusal := noteNoDecoMoney
	for range decoTries {
		result, err := h.decoHoleService.AddDecoHoleLevel(ctx.Context, charID, int(position))
		if err != nil {
			if errors.Is(err, appdress.ErrDecoHoleInsufficientMoney) {
				refusal = err.Error()
			}
			h.logger.Debug("addDecoHoleLevelTenTimes stopped", zap.Int64("character_id", charID), zap.Error(err))
			break
		}
		state = result.State
		if result.SpentDecoSilver == 0 && result.SpentMoney == 0 {
			break
		}
		paid = appdress.DecoHoleLevelResult{
			SpentDecoSilver: paid.SpentDecoSilver + result.SpentDecoSilver,
			DecoSilverAfter: result.DecoSilverAfter,
			SpentMoney:      paid.SpentMoney + result.SpentMoney,
			MoneyAfter:      result.MoneyAfter,
		}
	}
	if state == nil {
		return nil, ctx.Connection.SendCallback("onMidNote", refusal)
	}
	tellDecoCost(ctx, charID, &paid)
	h.refreshDecoStats(ctx, charID)
	return appdress.DecoHoleStateToWire(charID, state), nil
}
