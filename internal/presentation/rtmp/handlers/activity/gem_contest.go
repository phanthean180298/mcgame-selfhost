// Open-sourced by BaoLT

// Gem contest panel (activity 79). Event points go to the character's own balance and are spent in the
// credit shop number 6. The ranking keeps the best round of the week; its awards are not open.
package activity

import (
	"mcgame-server/internal/application/minigame"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	contestBoard = "gem_contest_best"
	contestShop  = 6
	contestTime  = "Thứ hai - Chủ nhật"
)

func (h *Handler) registerContest(dispatcher *rtmp.RPCDispatcher) {
	for method, play := range map[string]fairPlay{
		"getXCDSData":       h.showContest,
		"XCDSStartNewRound": h.startContest,
		"XCDSMoveBox":       h.swapContest,
		"XCDSRefresh":       h.mixContest,
		"xcdsDiabetesBuy":   h.extendContest,
		"xcdsEndThisRound":  h.endContest,
		"XCDSGetRank":       h.rankContest,
		"XCDSGetAward":      h.noFairRank,
		"XCDSOpenShop":      h.openContestShop,
	} {
		dispatcher.Register(method, h.fairHandler(method, play))
	}
}

func contestData(contest minigame.Contest) interface{} {
	if !contest.Playing() {
		return nil
	}
	return map[string]interface{}{
		"leftNum": contest.Left, "score": contest.Points, "state": fairState(false), "data": gemBoard(contest.Board),
	}
}

func (h *Handler) contestBest(ctx *rtmp.RPCContext, characterID int64) int64 {
	if h.scores == nil {
		return 0
	}
	best, err := h.scores.Own(ctx.Context, characterID, contestBoard, h.scores.Week())
	if err != nil {
		h.logger.Error("gem contest best not read", zap.Int64("character_id", characterID), zap.Error(err))
	}
	return best
}

func (h *Handler) sendContest(ctx *rtmp.RPCContext, character *domainchar.Character, contest minigame.Contest) error {
	return ctx.Connection.SendCallback("onXCDSGetData", map[string]interface{}{
		"flag":       map[string]interface{}{"r": contest.Rounds, "hs": h.contestBest(ctx, character.ID)},
		"data":       contestData(contest),
		"point":      character.Xcds2403p,
		"activeTime": contestTime,
		"awardTime":  contestTime,
	})
}

func (h *Handler) showContest(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	contest, err := h.minigames.Contest(ctx.Context, character.ID)
	if err != nil {
		return nil, err
	}
	return nil, h.sendContest(ctx, character, contest)
}

func (h *Handler) startContest(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	contest, err := h.minigames.Contest(ctx.Context, character.ID)
	if err != nil {
		return nil, err
	}
	price := contest.RoundGold()
	err = h.payGame(ctx, character, price, func() (err error) {
		contest, err = h.minigames.StartContest(ctx.Context, character.ID, price)
		return err
	})
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return nil, nil
	}
	return nil, h.sendContest(ctx, character, contest)
}

func (h *Handler) swapContest(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	places, err := fairNumbers(args, 2)
	if err != nil {
		return nil, err
	}
	contest, steps, err := h.minigames.SwapContest(ctx.Context, character.ID, places[0], places[1])
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return h.showContest(ctx, character, nil)
	}
	if contest.MustEnd() {
		_ = ctx.Connection.SendCallback("onXCDSRoundEnd", true)
	}
	return nil, ctx.Connection.SendCallback("onXCDSMoveBox", map[string]interface{}{"flag": true, "steps": gemSteps(steps)})
}

func (h *Handler) mixContest(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	contest, err := h.minigames.MixContest(ctx.Context, character.ID)
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return nil, nil
	}
	if contest.MustEnd() {
		_ = ctx.Connection.SendCallback("onXCDSRoundEnd", true)
	}
	return map[string]interface{}{"data": contestData(contest)}, nil
}

func (h *Handler) extendContest(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	contest := minigame.Contest{}
	err := h.payGame(ctx, character, minigame.ContestExtraGold, func() (err error) {
		contest, err = h.minigames.ExtendContest(ctx.Context, character.ID)
		return err
	})
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return nil, nil
	}
	return map[string]interface{}{"num": contest.Left}, nil
}

func (h *Handler) endContest(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	contest, err := h.minigames.EndContest(ctx.Context, character.ID)
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return nil, nil
	}
	if h.scores != nil && contest.Points > 0 {
		if err := h.scores.Highest(ctx.Context, character.ID, contestBoard, h.scores.Week(), int64(contest.Points)); err != nil {
			h.logger.Error("gem contest best not saved", zap.Int64("character_id", character.ID), zap.Error(err))
		}
	}
	if err := h.giveGamePoints(ctx, character, domainchar.CurrencyXcds2403p, contest.Award()); err != nil {
		return nil, err
	}
	return map[string]interface{}{
		"point": character.Xcds2403p, "flag": map[string]interface{}{"hs": h.contestBest(ctx, character.ID)},
	}, nil
}

func (h *Handler) giveGamePoints(ctx *rtmp.RPCContext, character *domainchar.Character, currency, amount int) error {
	if amount <= 0 {
		return nil
	}
	known, ok := domainchar.GameCurrencyDescriptor(currency)
	if !ok {
		return pkgerrors.ErrInvalidInput
	}
	if err := character.AddCurrency(currency, amount); err != nil {
		return err
	}
	if err := h.characterRepo.Update(ctx.Context, character); err != nil {
		h.logger.Error("event points not given", zap.Int64("character_id", character.ID), zap.String("currency", known.ClientKey), zap.Int("amount", amount), zap.Error(err))
		return err
	}
	total, _ := character.GetGameCurrencyTotal(currency)
	return ctx.Connection.SendCallback("onUPP", map[string]interface{}{known.ClientKey: total})
}

func (h *Handler) rankContest(ctx *rtmp.RPCContext, _ *domainchar.Character, _ []interface{}) (interface{}, error) {
	if h.scores == nil {
		return nil, pkgerrors.ErrSystemError
	}
	entries, err := h.scores.Top(ctx.Context, contestBoard, h.scores.Week(), false)
	if err != nil {
		return nil, err
	}
	rows := make([]interface{}, len(entries))
	for i, entry := range entries {
		rows[i] = map[string]interface{}{"r": i + 1, "sn": entry.Name, "s": entry.Score}
	}
	return nil, ctx.Connection.SendCallback("onXCDSRank", rows)
}

func (h *Handler) openContestShop(ctx *rtmp.RPCContext, _ *domainchar.Character, _ []interface{}) (interface{}, error) {
	return nil, ctx.Connection.SendCallback("openShopById", contestShop)
}
