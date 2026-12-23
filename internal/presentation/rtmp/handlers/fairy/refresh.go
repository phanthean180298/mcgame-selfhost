// Open-sourced by BaoLT

// What the player sees after a fairy change: the reason for a refusal and the new
// stats of the character.
package fairy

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

type SceneBroadcaster interface {
	BroadcastToScene(channelID, mapID int, excludeConnID uint32, callback string, args ...any)
}

func (h *Handler) SetSceneBroadcaster(scene SceneBroadcaster) {
	h.scene = scene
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
		h.logger.Warn("fairy balances not sent", zap.Int64("character_id", charID), zap.Error(err))
		return
	}
	if ctx.Connection != nil {
		_ = ctx.Connection.SendCallback("onUPP", balances)
	}
}

func (h *Handler) showInScene(ctx *rtmp.RPCContext, charID int64) {
	if ctx.Connection == nil {
		return
	}
	callback, payload := "onFairyOff", any(charID)
	if code, ok := h.service.GuardLook(ctx.Context, charID); ok {
		callback = "onFairyOn"
		payload = map[string]interface{}{"cid": charID, "fairy": map[string]interface{}{"resCode": code}}
	}
	if h.scene == nil {
		h.push(ctx, callback, payload)
		return
	}
	mapID, _ := ctx.Connection.GetSceneInfo()
	h.scene.BroadcastToScene(ctx.Connection.GetChannelID(), mapID, 0, callback, payload)
}
