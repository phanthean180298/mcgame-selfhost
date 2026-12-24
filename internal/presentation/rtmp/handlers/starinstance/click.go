// Open-sourced by BaoLT

// ClickWarMap handler initiates a star instance battle with validation for all party members.
package starinstance

import (
	appactivity "mcgame-server/internal/application/activity"
	appstarinstance "mcgame-server/internal/application/starinstance"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

func (h *Handler) ClickWarMap(ctx *rtmp.RPCContext, args []any) (any, error) {
	h.logger.Info("ClickWarMap called",
		zap.Uint32("conn_id", ctx.ConnID),
		zap.String("character_id", ctx.CharacterID),
		zap.Any("args", args))

	charID, ok := characterIDFromCtx(ctx)
	if !ok {
		return map[string]any{"c": 0}, nil
	}

	if len(args) < 2 {
		return map[string]any{"c": 0}, nil
	}
	sid, err := parseIntArg(args[0])
	if err != nil || sid < 1 || sid > 12 {
		return map[string]any{"c": 0}, nil
	}
	level, err := parseIntArg(args[1])
	if err != nil || level < 1 || level > 12 {
		return map[string]any{"c": 0}, nil
	}

	roster := h.fights.PalaceRoster(ctx, charID)
	result, err := h.service.ClickWarMap(ctx.Context, charID, roster, sid, level, func() error {
		return h.fights.StartPalaceFight(ctx, roster, sid, level)
	})
	if err != nil {
		h.logger.Error("ClickWarMap: service error",
			zap.Int64("char_id", charID),
			zap.Error(err))
		return map[string]any{"c": 0}, nil
	}

	if result.Code != appstarinstance.ClickAccepted {
		resp := map[string]any{
			"c": result.Code,
			"d": map[string]any{
				"id":   result.OffenderID,
				"name": result.OffenderName,
			},
		}
		h.logger.Warn("ClickWarMap: validation failed",
			zap.Int64("char_id", charID),
			zap.Int("code", result.Code),
			zap.Int64("offender_id", result.OffenderID),
			zap.String("offender_name", result.OffenderName))
		return resp, nil
	}

	if ctx.Connection != nil {
		_ = ctx.Connection.SendCallback("updateWarMapStatus", map[string]any{
			"snum": result.LeaderUsed,
		})
	}

	h.logger.Info("ClickWarMap: fight opened",
		zap.Int64("char_id", charID),
		zap.Int("sid", sid),
		zap.Int("level", level))

	ctx.RecordDaily(appactivity.DiaryStarPalace)
	return map[string]any{"c": 1}, nil
}
