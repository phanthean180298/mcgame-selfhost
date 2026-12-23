// Open-sourced by BaoLT

// What the player sees after an awakening: the reason for a refusal and the new
// stats of the character.
package awaken

import (
	"context"

	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/rtmp"
	"mcgame-server/internal/presentation/rtmp/utils"

	"go.uber.org/zap"
)

type CharacterProvider interface {
	GetCharacter(ctx context.Context, charID int64) (*domainchar.Character, error)
}

func (h *Handler) SetStatSources(stats utils.StatRefreshService, characters CharacterProvider) {
	h.stats, h.characters = stats, characters
}

func (h *Handler) refuse(ctx *rtmp.RPCContext, method string, charID int64, err error) (interface{}, error) {
	h.logger.Warn(method+" refused", zap.Int64("character_id", charID), zap.Error(err))
	if ctx.Connection != nil {
		_ = ctx.Connection.SendCallback("onSystemMidMsgOrNote", err.Error())
	}
	return nil, nil
}

func (h *Handler) refreshStats(ctx *rtmp.RPCContext, charID int64) {
	if h.stats == nil || h.characters == nil {
		return
	}
	char, err := h.characters.GetCharacter(ctx.Context, charID)
	if err != nil {
		h.logger.Warn("stats not refreshed", zap.Int64("character_id", charID), zap.Error(err))
		return
	}
	utils.SendInitViewProp(ctx, h.stats, char)
}

func (h *Handler) pushBalances(ctx *rtmp.RPCContext, charID int64) {
	balances, err := h.service.Balances(ctx.Context, charID)
	if err != nil {
		h.logger.Warn("awakening balances not sent", zap.Int64("character_id", charID), zap.Error(err))
		return
	}
	if ctx.Connection != nil {
		_ = ctx.Connection.SendCallback("onUPP", balances)
	}
}
