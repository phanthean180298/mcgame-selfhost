// Open-sourced by BaoLT

// Activity progress handlers cover diary state and ranking views.
package activity

import (
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

func (h *Handler) GetCharDiaryData(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	_, characterID, err := h.characterID(ctx, "GetCharDiaryData")
	if err != nil {
		return nil, err
	}

	if h.dailyActService == nil {
		h.logger.Warn("GetCharDiaryData: daily act service not wired",
			zap.Uint32("conn_id", ctx.ConnID),
			zap.Int64("character_id", characterID))
		return map[string]interface{}{"ad": false, "act": int64(0)}, nil
	}

	state, err := h.dailyActService.GetState(ctx.Context, characterID)
	if err != nil {
		h.logger.Error("GetCharDiaryData: failed to load state",
			zap.Uint32("conn_id", ctx.ConnID),
			zap.Int64("character_id", characterID),
			zap.Error(err))
		return nil, pkgerrors.ErrSystemError
	}

	return state, nil
}

func (h *Handler) GetGuildWarRank(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	_, characterID, err := h.characterID(ctx, "GetGuildWarRank")
	if err != nil {
		return nil, err
	}

	h.logger.Debug("GetGuildWarRank: guild war is not open, returning an empty board",
		zap.Uint32("conn_id", ctx.ConnID),
		zap.Int64("character_id", characterID))

	return map[string]interface{}{}, nil
}
