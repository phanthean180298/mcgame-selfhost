// Open-sourced by BaoLT

package petarena

import (
	"fmt"
	"mcgame-server/internal/infrastructure/rtmp"
	"mcgame-server/internal/presentation/rtmp/utils"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const petTeamKey = "conf1"

func (h *Handler) GetPetArenaData(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}

	enemies, err := h.arenaService.GetEnemies(ctx.Context, characterID)
	if err != nil {
		return rtmp.ErrorToResponse(err), nil
	}
	_ = ctx.Connection.SendCallback(h.name("onGetEnemies"), enemies)
	h.logger.Debug("Pet arena enemies retrieved", zap.Int64("character_id", characterID))
	return enemies, nil
}

func (h *Handler) GetPetArenaActivityInfo(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return h.arenaService.GetActivityInfo(ctx.Context), nil
}

func (h *Handler) GetPetArenaDataActivity(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	enemies, err := h.arenaService.GetEnemies(ctx.Context, characterID)
	if err != nil {
		return rtmp.ErrorToResponse(err), nil
	}
	_ = ctx.Connection.SendCallback("getEnemiesActivity", enemies)
	return enemies, nil
}

func (h *Handler) GetPetArenaRank(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	payload, err := h.arenaService.GetArenaRankPayload(ctx.Context, characterID)
	if err != nil {
		return rtmp.ErrorToResponse(err), nil
	}
	_ = ctx.Connection.SendCallback(h.name("onPetArenaRank"), payload)
	return payload, nil
}

func (h *Handler) GetPetRankAward(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}

	award, total, err := h.arenaService.ClaimWeekAward(ctx.Context, characterID)
	if err != nil {
		h.refuse(ctx, characterID, err)
		return nil, nil
	}
	h.logger.Info("Pet arena week award paid", zap.Int64("character_id", characterID), zap.Int("points", award))
	_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{h.pointKey(): total})
	return nil, ctx.Connection.SendCallback("onMidNote", fmt.Sprintf("Nhận thưởng xếp hạng: %d %s", award, h.pointName))
}

func (h *Handler) GetPetArenaSysMsg(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return map[string]interface{}{
		"messages": h.arenaService.GetSystemMessages(ctx.Context),
	}, nil
}

func (h *Handler) GetPetArenaConf(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	team, err := h.arenaService.Team(ctx.Context, characterID)
	if err != nil {
		return rtmp.ErrorToResponse(err), nil
	}
	payload := map[string]interface{}{petTeamKey: team}
	if h.suffix != "" {
		if payload["pets"], err = h.arenaService.AllowedPets(ctx.Context, characterID); err != nil {
			return rtmp.ErrorToResponse(err), nil
		}
	}
	if err := ctx.Connection.SendCallback(h.name("onGetPetConf"), payload); err != nil {
		h.logger.Warn("Failed to send onGetPetConf callback", zap.Error(err))
	}
	config := h.arenaService.GetConfig()
	return map[string]interface{}{
		"season":              config.Season,
		"maxTickets":          config.MaxTickets,
		"ticketRefreshHours":  config.TicketRefreshHours,
		"baseRating":          config.BaseRating,
		"ratingKFactor":       config.RatingKFactor,
		"winStreakBonusStart": config.WinStreakBonusStart,
	}, nil
}

func (h *Handler) GetPetConf(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}

	payload, err := h.arenaService.GetPetFightConfig(ctx.Context, characterID, "farm")
	if err != nil {
		return rtmp.ErrorToResponse(err), nil
	}

	if _, ok := payload[petTeamKey].(map[string]interface{}); !ok {
		payload = map[string]interface{}{petTeamKey: map[string]interface{}{}}
	}

	if err := ctx.Connection.SendCallback("onGetPetConf", payload); err != nil {
		h.logger.Warn("Failed to send onGetPetConf callback", zap.Error(err))
	}

	return payload, nil
}

func (h *Handler) PetFightConf(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if err := ensureArgs(args, 1); err != nil {
		return nil, err
	}

	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}

	confData, ok := utils.PlainAMF(args[0]).(map[string]interface{})
	if !ok {
		return nil, pkgerrors.ErrInvalidArgs
	}

	payload := map[string]interface{}{
		petTeamKey: confData,
	}

	if err := h.arenaService.SavePetFightConfig(ctx.Context, characterID, "farm", payload); err != nil {
		return rtmp.ErrorToResponse(err), nil
	}

	isXiulianshi := false
	if len(args) >= 3 {
		switch typed := args[2].(type) {
		case bool:
			isXiulianshi = typed
		case float64:
			isXiulianshi = typed != 0
		}
	}

	callback := "onSubPetConf"
	if isXiulianshi {
		callback = "onSubPetConfMT"
	}
	if err := ctx.Connection.SendCallback(callback, true); err != nil {
		h.logger.Warn("Failed to send pet fight config callback", zap.Error(err))
	}

	return map[string]interface{}{"success": true}, nil
}

func (h *Handler) PetArenaTicket(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	if err := ensureArgs(args, 2); err != nil {
		return nil, err
	}
	teamName, _ := args[0].(string)
	confData, ok := utils.PlainAMF(args[1]).(map[string]interface{})
	if !ok {
		return nil, pkgerrors.ErrInvalidArgs
	}

	if _, err := h.arenaService.RegisterArenaEntry(ctx.Context, characterID, teamName, confData); err != nil {
		h.refuse(ctx, characterID, err)
		return nil, nil
	}
	enemies, err := h.arenaService.GetEnemies(ctx.Context, characterID)
	if err != nil {
		return rtmp.ErrorToResponse(err), nil
	}
	_ = ctx.Connection.SendCallback(h.name("onGetEnemies"), enemies)
	_ = ctx.Connection.SendCallback("a", h.entryNote)
	return enemies, nil
}

func (h *Handler) GetLastPetArenaRank(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	groups, err := h.arenaService.LastWeekRanks(ctx.Context)
	if err != nil {
		return nil, err
	}
	return groups, nil
}

func ensureArgs(args []interface{}, size int) error {
	if len(args) < size {
		return pkgerrors.ErrInvalidArgs
	}
	return nil
}
