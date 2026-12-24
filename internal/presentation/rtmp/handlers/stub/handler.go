// Open-sourced by BaoLT

// Stub handler core for placeholder RPC registrations.
// The limited-time shop has no goods, but it must be answered: a nil result is never sent, and the shop panel
// fills its first page only when this answer comes.
package stub

import (
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

type Handler struct {
	logger *zap.Logger
}

func NewHandler(logger *zap.Logger) *Handler {
	return &Handler{logger: logger}
}

func (h *Handler) RegisterHandlers(dispatcher *rtmp.RPCDispatcher) {
	methods := []string{
		"getRepeatSysMsg",
		"getHeadline",
		"closeAuction",
		"getCharStateClient",
		"fixFlyState",
		"auctionSearch",
		"submitAddict",
		"callGm",
		"shopClosePanel",
		"product",
		"gtg",
		"ex",
		"gg",
		"getGuildInfo",
		"getGuildList",
		"getDailyOnlineAct",
		"getActivityInfo",
		"inInstanceMap",
		"onlineReport",
	}

	for _, method := range methods {
		dispatcher.Register(method, h.stubHandler(method))
	}
	dispatcher.Register("getLimitTimeShop", h.emptyLimitedShop)
}

func (h *Handler) stubHandler(_ string) rtmp.HandlerFunc {
	return func(_ *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
		return nil, nil
	}
}

func (h *Handler) emptyLimitedShop(_ *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	return map[string]interface{}{}, nil
}
