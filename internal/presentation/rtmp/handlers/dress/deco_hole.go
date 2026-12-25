// Open-sourced by BaoLT

// addDecoHoleLevel handler — upgrades a decoration hole to the next level.
// Request: [position:int] — hole position (1-4).
// Reply: _result = full decoInfo map (position -> hole row), same shape as cData.decoInfo.
// Spends DecoSilver and bound money (cost_num and cost_sil of TBL_DECO_HOLE). On max-level or RNG fail returns current state.
// Security: position validated server-side against [1,4] enum; charID from session (never payload).
package dress

import (
	"errors"

	"go.uber.org/zap"

	appdress "mcgame-server/internal/application/dress"
	"mcgame-server/internal/infrastructure/rtmp"
)

func (h *Handler) AddDecoHoleLevel(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	charID, ok := h.characterID(ctx)
	if !ok {
		return nil, nil
	}

	if len(args) < 1 {
		h.logger.Warn("addDecoHoleLevel: missing position arg", zap.Int64("character_id", charID))
		return nil, nil
	}
	position, posOk := toInt64(args[0])
	if !posOk || position < 1 || position > 4 {
		h.logger.Warn("addDecoHoleLevel: invalid position", zap.Int64("character_id", charID), zap.Any("arg", args[0]))
		return nil, nil
	}

	if h.decoHoleService == nil {
		return nil, nil
	}

	result, err := h.decoHoleService.AddDecoHoleLevel(ctx.Context, charID, int(position))
	if err != nil {
		if errors.Is(err, appdress.ErrDecoHoleInvalidPosition) {
			h.logger.Warn("addDecoHoleLevel: invalid position rejected by service", zap.Int64("character_id", charID), zap.Int64("position", position))
			return nil, nil
		}
		if errors.Is(err, appdress.ErrDecoHoleInsufficientSil) || errors.Is(err, appdress.ErrDecoHoleInsufficientMoney) {
			h.logger.Debug("addDecoHoleLevel: not enough to pay", zap.Int64("character_id", charID))
			h.tellRefusal(ctx, err)
			return nil, nil
		}
		h.logger.Error("addDecoHoleLevel: service error", zap.Int64("character_id", charID), zap.Error(err))
		return nil, nil
	}

	tellDecoCost(ctx, charID, result)

	h.refreshDecoStats(ctx, charID)
	wire := appdress.DecoHoleStateToWire(charID, result.State)
	return wire, nil
}

func tellDecoCost(ctx *rtmp.RPCContext, charID int64, paid *appdress.DecoHoleLevelResult) {
	if ctx.Connection == nil {
		return
	}
	if paid.SpentDecoSilver > 0 {
		_ = ctx.Connection.SendCallback("onAddMoney", float64(charID), "decoSilver", float64(-paid.SpentDecoSilver), float64(paid.DecoSilverAfter))
	}
	if paid.SpentMoney > 0 {
		_ = ctx.Connection.SendCallback("onAddMoney", float64(charID), "moneyBind", float64(-paid.SpentMoney), float64(paid.MoneyAfter))
	}
}
