// Open-sourced by BaoLT

// Ranking handler registers RPC handlers for player ranking queries.
// rankGet returns the cached board of a category; a board without data on this server is empty.
// getRankList belongs to the cross-server battle, which is not open, so it returns nothing.
package ranking

import (
	appranking "mcgame-server/internal/application/ranking"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

type Handler struct {
	rankings *appranking.Service
	race     func() []interface{}
	logger   *zap.Logger
}

func NewHandler(rankings *appranking.Service, logger *zap.Logger) *Handler {
	return &Handler{rankings: rankings, logger: logger}
}

func (h *Handler) RegisterHandlers(dispatcher *rtmp.RPCDispatcher) {
	dispatcher.Register("rankGet", h.RankGet)
	dispatcher.Register("getRankList", h.GetRankList)
}

func (h *Handler) SetRace(rows func() []interface{}) { h.race = rows }
