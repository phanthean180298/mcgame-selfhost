// Open-sourced by BaoLT

// Explorer medal levels for gold: one level for 50, or a whole medal of ten levels for 500.
package activity

import (
	"errors"

	appexplorermedal "mcgame-server/internal/application/explorermedal"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/rtmp"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	medalLevelGold   = 50
	medalWholeLevels = 10
	medalWholeChoice = 1
)

func (h *Handler) buyEMedalLevels(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	numbers, err := fairNumbers(args, 2)
	if err != nil {
		return nil, err
	}
	if h.explorerMedalSvc == nil {
		return nil, pkgerrors.ErrSystemError
	}
	levels := 1
	if numbers[1] == medalWholeChoice {
		levels = medalWholeLevels
	}
	result := appexplorermedal.LevelUpResult{}
	err = h.payGame(ctx, character, levels*medalLevelGold, func() (err error) {
		result, err = h.explorerMedalSvc.Advance(ctx.Context, character.ID, levels)
		return err
	})
	if errors.Is(err, appexplorermedal.ErrAtMaxLevel) {
		return nil, ctx.Connection.SendCallback("onSystemSay", "Không thể tăng thêm số cấp này")
	}
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return nil, nil
	}
	rtmputils.SendStatRefreshUPP(ctx, h.itemService, character)
	return nil, ctx.Connection.SendCallback("updateEMPanel", []interface{}{result.Level, result.PropMap, result.Score, 0})
}
