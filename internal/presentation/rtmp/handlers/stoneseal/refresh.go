// Open-sourced by BaoLT

// What the player sees after a stone seal change: the reason for a refusal and the new
// stats of the character.
package stoneseal

import (
	"context"
	"strings"

	appstoneseal "mcgame-server/internal/application/stoneseal"
	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"
	"mcgame-server/internal/presentation/rtmp/utils"

	"go.uber.org/zap"
)

type ItemView interface {
	BuildClientItemDTO(it *domainitem.Item) map[string]interface{}
}

type CharacterProvider interface {
	GetCharacter(ctx context.Context, charID int64) (*domainchar.Character, error)
}

func (h *Handler) SetStatSources(stats utils.StatRefreshService, characters CharacterProvider) {
	h.stats, h.characters = stats, characters
}

func (h *Handler) refuse(ctx *rtmp.RPCContext, method string, charID int64, err error) (interface{}, error) {
	h.logger.Warn(method+" refused", zap.Int64("character_id", charID), zap.Error(err))
	if ctx.Connection != nil {
		_ = ctx.Connection.SendCallback("onSystemMidMsgOrNote", strings.SplitN(err.Error(), "\n", 2)[0])
	}
	return failResp(), nil
}

func (h *Handler) done(ctx *rtmp.RPCContext, charID int64, data map[string]interface{}) (interface{}, error) {
	h.pushBalances(ctx, charID)
	h.refreshStats(ctx, charID)
	return okResp(data), nil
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
		h.logger.Warn("stone seal balances not sent", zap.Int64("character_id", charID), zap.Error(err))
		return
	}
	if ctx.Connection != nil {
		_ = ctx.Connection.SendCallback("onUPP", balances)
	}
}

func (h *Handler) SetItemView(view ItemView) {
	h.itemView = view
}

func (h *Handler) pushBag(ctx *rtmp.RPCContext, changes []appstoneseal.BagChange) {
	if ctx.Connection == nil || h.itemView == nil {
		return
	}
	for _, change := range changes {
		if change.Deleted {
			_ = ctx.Connection.SendCallback("onDelCharactorSlot", float64(change.Item.ID), float64(change.Item.CalculateSID()))
			continue
		}
		_ = ctx.Connection.SendCallback("onAddCharactorSlot", h.itemView.BuildClientItemDTO(change.Item))
	}
}
