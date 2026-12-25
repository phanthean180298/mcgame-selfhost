// Open-sourced by BaoLT

// Achievement reward claim handler.
package achievement

import (
	"strconv"

	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const claimRefused = "Chưa nhận được phần thưởng thành tựu, hãy thử lại"

func (h *Handler) GetAchieveAward(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	if h.achievementService == nil || h.gameDataManager == nil {
		return map[string]interface{}{"flag": false}, nil
	}

	achievementID, err := parseAchievementID(args[0])
	if err != nil {
		return nil, pkgerrors.ErrInvalidArgs
	}

	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}

	template := h.gameDataManager.GetAchievement(int(achievementID))
	if template == nil || int(template.IsAward) <= 0 {
		return map[string]interface{}{"flag": false}, nil
	}

	prizes := h.rewardsOf(template)
	if refusal := h.roomFor(ctx.Context, characterID, prizes); refusal != "" {
		_ = ctx.Connection.SendCallback("onRedMsg", refusal)
		return map[string]interface{}{"flag": false}, nil
	}
	if err := h.achievementService.Claim(ctx.Context, characterID, achievementID); err != nil {
		h.logger.Warn("Failed to claim achievement reward",
			zap.Int64("character_id", characterID),
			zap.Int64("achievement_id", achievementID),
			zap.Error(err))
		_ = ctx.Connection.SendCallback("onRedMsg", claimRefused)
		return map[string]interface{}{"flag": false}, nil
	}
	if given, err := h.give(ctx, characterID, prizes); err != nil {
		h.logger.Error("Achievement reward not given in full",
			zap.Int64("character_id", characterID), zap.Int64("achievement_id", achievementID), zap.Int("given", given), zap.Error(err))
		if given == 0 {
			if backErr := h.achievementService.GiveBack(ctx.Context, characterID, achievementID); backErr != nil {
				h.logger.Error("Achievement claim not reopened", zap.Int64("character_id", characterID), zap.Int64("achievement_id", achievementID), zap.Error(backErr))
			}
			_ = ctx.Connection.SendCallback("onRedMsg", claimRefused)
			return map[string]interface{}{"flag": false}, nil
		}
	}
	h.grantStructuredReward(ctx, characterID, template)
	_ = ctx.Connection.SendCallback("updateAchieveAwardLog", map[string]interface{}{"aid": achievementID, "num": 1})

	return map[string]interface{}{"flag": true, "aid": achievementID}, nil
}

func parseAchievementID(value interface{}) (int64, error) {
	switch typed := value.(type) {
	case float64:
		return int64(typed), nil
	case int:
		return int64(typed), nil
	case int64:
		return typed, nil
	default:
		return 0, pkgerrors.ErrInvalidArgs
	}
}
