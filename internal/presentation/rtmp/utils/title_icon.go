// Puts the state of a title that was just gained into the row of long buffs. Lasting titles have none until they are worn.
package utils

import (
	"context"

	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

type TitleIcons interface {
	TimedIcon(ctx context.Context, characterID int64, titleID int) (map[string]any, error)
}

func SendTitleIcon(ctx *rtmp.RPCContext, titles TitleIcons, characterID int64, titleID int, logger *zap.Logger) {
	if ctx == nil || ctx.Connection == nil || titles == nil {
		return
	}
	icon, err := titles.TimedIcon(ctx.Context, characterID, titleID)
	if err != nil {
		if logger != nil {
			logger.Warn("The icon of a new title could not be read", zap.Int64("character_id", characterID), zap.Int("title_id", titleID), zap.Error(err))
		}
		return
	}
	if icon != nil {
		_ = ctx.Connection.SendCallback("upLongBuff", icon)
	}
}
