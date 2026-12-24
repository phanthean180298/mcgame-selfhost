// Open-sourced by BaoLT

package ranking

import (
	appranking "mcgame-server/internal/application/ranking"
	pkgerrors "mcgame-server/pkg/errors"

	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

var allowedCategories = map[string]bool{
	"expBattle":    true,
	"exp":          true,
	"money":        true,
	"pop":          true,
	"popWeek":      true,
	"popMonth":     true,
	"totalBp":      true,
	"lastWeekBp":   true,
	"achPoint":     true,
	"treasureHunt": true,
}

func toClientRows(entries []appranking.Entry) []interface{} {
	rows := make([]interface{}, 0, len(entries))
	for _, entry := range entries {
		guild := entry.Guild
		if guild == "" {
			guild = "Không có bang"
		}
		rows = append(rows, map[string]interface{}{
			"id":    float64(entry.CharacterID),
			"name":  entry.Name,
			"guild": guild,
			"value": float64(entry.Value),
		})
	}
	return rows
}

func (h *Handler) RankGet(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if ctx.CharacterID == "" {
		h.logger.Warn("RankGet: no character in session",
			zap.Uint32("conn_id", ctx.ConnID))
		return nil, pkgerrors.ErrUnauthorized
	}

	if len(args) == 0 {
		h.logger.Warn("RankGet: missing category argument",
			zap.Uint32("conn_id", ctx.ConnID))
		return nil, pkgerrors.ErrInvalidArgs
	}

	category, ok := args[0].(string)
	if !ok || category == "" {
		h.logger.Warn("RankGet: category argument is not a string",
			zap.Uint32("conn_id", ctx.ConnID))
		return nil, pkgerrors.ErrInvalidArgs
	}

	if !allowedCategories[category] {
		h.logger.Warn("RankGet: unknown category rejected",
			zap.Uint32("conn_id", ctx.ConnID),
			zap.String("category", category))
		return nil, pkgerrors.ErrInvalidArgs
	}

	if category == "treasureHunt" && h.race != nil {
		return map[string]interface{}{"data": h.race(), "name": category}, nil
	}

	return map[string]interface{}{
		"data": toClientRows(h.rankings.Board(category)),
		"name": category,
	}, nil
}

func (h *Handler) GetRankList(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	h.logger.Debug("GetRankList: stub — no backing data",
		zap.Uint32("conn_id", ctx.ConnID))
	return nil, nil
}
