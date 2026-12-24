// Open-sourced by BaoLT

// Explorer medal progress for gold: 50 gold add 50 points and 500 gold add 500, as the buttons of the panel
// say. They also speak of a small and a big critical chance without a number; there is none here yet.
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
	medalSmallGold = 50
	medalLargeGold = 500
	medalLargePick = 1
)

func (h *Handler) buyEMedalProgress(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	numbers, err := fairNumbers(args, 2)
	if err != nil {
		return nil, err
	}
	if h.explorerMedalSvc == nil {
		return nil, pkgerrors.ErrSystemError
	}
	gold := medalSmallGold
	if numbers[1] == medalLargePick {
		gold = medalLargeGold
	}
	result := appexplorermedal.LevelUpResult{}
	err = h.payGame(ctx, character, gold, func() (err error) {
		result, err = h.explorerMedalSvc.AddProgress(ctx.Context, character.ID, gold)
		return err
	})
	if errors.Is(err, appexplorermedal.ErrAtMaxLevel) {
		return nil, ctx.Connection.SendCallback("onSystemSay", "Đã đạt Huy Chương cao cấp nhất")
	}
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return nil, nil
	}
	rtmputils.SendStatRefreshUPP(ctx, h.itemService, character)
	return nil, ctx.Connection.SendCallback("updateEMPanel", []interface{}{result.Level, result.PropMap, result.Score, result.Progress})
}
