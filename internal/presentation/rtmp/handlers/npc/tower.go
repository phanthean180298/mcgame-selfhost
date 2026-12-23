// Open-sourced by BaoLT

// The phantom tower's keeper: shows the climb and starts the fight for the next floor.
package npc

import (
	"context"
	"fmt"
	"strconv"

	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const towerLabelText = "Khiêu chiến Ma Ảnh"

type Tower interface {
	TowerProgress(ctx context.Context, characterID int64) (climbed, top int, err error)
	ChallengeTower(ctx *rtmp.RPCContext) error
}

func (h *Handler) SetTower(tower Tower) {
	h.tower = tower
}

func (h *Handler) challengeTower(ctx *rtmp.RPCContext) error {
	if h.tower == nil {
		return pkgerrors.ErrSystemError
	}
	return h.tower.ChallengeTower(ctx)
}

func (h *Handler) towerLabel(ctx *rtmp.RPCContext) string {
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil || h.tower == nil {
		return towerLabelText
	}
	climbed, _, err := h.tower.TowerProgress(ctx.Context, characterID)
	if err != nil {
		h.logger.Warn("tower progress not read", zap.Int64("character_id", characterID), zap.Error(err))
		return towerLabelText
	}
	return fmt.Sprintf("%s tầng %d", towerLabelText, climbed+1)
}

func (h *Handler) showTowerProgress(ctx *rtmp.RPCContext, characterID int64) error {
	if h.tower == nil {
		return pkgerrors.ErrSystemError
	}
	climbed, top, err := h.tower.TowerProgress(ctx.Context, characterID)
	if err != nil {
		return err
	}
	return ctx.Connection.SendCallback("a", fmt.Sprintf("Số tầng đã khiêu chiến: %d\nTầng cao nhất: %d", climbed, top))
}
