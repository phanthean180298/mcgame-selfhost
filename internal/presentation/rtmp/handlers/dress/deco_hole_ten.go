// Ten tries on one decoration hole; stops at the last level or when the decoration silver runs out.
package dress

import (
	appdress "mcgame-server/internal/application/dress"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

const (
	decoTries       = 10
	decoHoles       = 4
	noteNoDecoMoney = "Không đủ Bạc Trang Trí"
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
	var spent, left int64
	for range decoTries {
		result, err := h.decoHoleService.AddDecoHoleLevel(ctx.Context, charID, int(position))
		if err != nil {
			h.logger.Debug("addDecoHoleLevelTenTimes stopped", zap.Int64("character_id", charID), zap.Error(err))
			break
		}
		state = result.State
		if result.SpentDecoSilver == 0 {
			break
		}
		spent, left = spent+result.SpentDecoSilver, result.DecoSilverAfter
	}
	if state == nil {
		return nil, ctx.Connection.SendCallback("onMidNote", noteNoDecoMoney)
	}
	if spent > 0 {
		_ = ctx.Connection.SendCallback("onAddMoney", float64(charID), "decoSilver", float64(-spent), float64(left))
	}
	h.refreshDecoStats(ctx, charID)
	return appdress.DecoHoleStateToWire(charID, state), nil
}
