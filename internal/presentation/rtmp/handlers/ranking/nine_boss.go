// Open-sourced by BaoLT

package ranking

import (
	"strconv"
	"time"

	appranking "mcgame-server/internal/application/ranking"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	thisServer = 1
	allServers = 2
)

func floorBoard(kind int, entries []appranking.Entry) map[string]interface{} {
	rows := make(map[string]interface{}, len(entries))
	for i, entry := range entries {
		rows[strconv.Itoa(i+1)] = map[string]interface{}{
			"rank":      i + 1,
			"name":      entry.Name,
			"guild":     entry.Guild,
			"bossIndex": int(entry.Value),
		}
	}
	return map[string]interface{}{"type": kind, "time": time.Now().UnixMilli(), "rankObj": rows}
}

func (h *Handler) GetNineBossRank(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	if ctx.CharacterID == "" {
		h.logger.Warn("GetNineBossRank: no character in session", zap.Uint32("conn_id", ctx.ConnID))
		return nil, pkgerrors.ErrUnauthorized
	}
	return []interface{}{nil, floorBoard(thisServer, h.rankings.Board(appranking.NineBoss)), floorBoard(allServers, nil)}, nil
}
