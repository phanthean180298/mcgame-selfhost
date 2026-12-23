// Open-sourced by BaoLT

// Secret Realm board (activity 59): dice, purchases, traps, help from friends and the two rankings.
// Rules live in application/treasurehunt; this file only answers the panel. Rankings run by the week.
package activity

import (
	"context"
	"errors"
	"strconv"
	"time"

	"mcgame-server/internal/application/scoreboard"
	"mcgame-server/internal/application/treasurehunt"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	huntScoreBoard = "hunt_score"
	huntSpeedBoard = "hunt_speed"
	huntDiceNotice = 15
	huntHelpLife   = 5 * time.Minute
)

type friendLister interface {
	GetFriendList(ctx context.Context, characterID int64) ([]map[string]any, error)
}

type huntHelp struct{ asker, friend int64 }

func (h *Handler) SetTreasureHunt(hunt *treasurehunt.Service, boards *scoreboard.Service, friends friendLister) {
	h.hunt, h.scores, h.friends = hunt, boards, friends
}

func (h *Handler) registerTreasureHunt(dispatcher *rtmp.RPCDispatcher) {
	for method, play := range map[string]fairPlay{
		"sthPlayIsInGroup":               h.openHunt,
		"getSecretTreasureHuntData":      h.showHunt,
		"SecretTreasureHuntGo":           h.rollHunt,
		"SecretTreasureHuntGoXY":         h.chooseHunt,
		"afterSTHPlayerStop":             h.stopHunt,
		"buySecTreaHuntSZ":               h.buyHuntDice,
		"setSTHIfCheck":                  h.quietHunt,
		"getTreaHuntJiechuGold":          h.priceHuntRescue,
		"SecTreaHuntGoldJiechu":          h.payHuntRescue,
		"getFriendOnlList":               h.listHuntFriends,
		"STHForHelp":                     h.askHuntHelp,
		"STHCancelTrip":                  h.answerHuntHelp,
		"friendSecTreaHuntJiechu":        h.refreshHuntHold,
		"getSTHScoreRank":                h.rankHunt(huntScoreBoard, "onGetSTHScoreRank", "score", false),
		"getSTHSpeedRank":                h.rankHunt(huntSpeedBoard, "onGetSTHSpeedRank", "time", true),
		"autoPlaySecretTreasureHunt":     h.startHuntAuto,
		"stopAutoPlaySecretTreasureHunt": h.stopHuntAuto,
		"autoSecretTeasureHuntComplete":  h.stepHuntAuto,
		"getSecretTreasureHuntLiJiGold":  h.priceHuntHurry,
		"AutoPlaySecretTreasureHuntLiJi": h.hurryHuntAuto,
	} {
		dispatcher.Register(method, h.fairHandler(method, func(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
			if h.hunt == nil || h.scores == nil {
				return nil, pkgerrors.ErrSystemError
			}
			return play(ctx, character, args)
		}))
	}
}

func (h *Handler) refuseHunt(ctx *rtmp.RPCContext, characterID int64, err error) (interface{}, error) {
	h.logger.Warn("treasure hunt request refused", zap.Int64("character_id", characterID), zap.Error(err))
	notices := map[error]int{
		treasurehunt.ErrStuck: 11, treasurehunt.ErrMoving: 7, treasurehunt.ErrDice: huntDiceNotice,
		treasurehunt.ErrLimit: 31, treasurehunt.ErrAuto: 7, errMazeGold: 29,
	}
	for known, notice := range notices {
		if errors.Is(err, known) {
			return nil, ctx.Connection.SendCallback("onSTHSysMidNote", notice)
		}
	}
	return nil, ctx.Connection.SendCallback("onSystemSay", "Thao tác chưa thành công, hãy thử lại")
}

func (h *Handler) openHunt(_ *rtmp.RPCContext, _ *domainchar.Character, _ []interface{}) (interface{}, error) {
	return map[string]interface{}{"openflag": true, "group": true}, nil
}

func huntDice(state treasurehunt.State) map[string]interface{} {
	return map[string]interface{}{
		"pt": state.Plain, "xy": state.Lucky, "all": state.Bought, "check": huntQuiet(state),
	}
}

func huntQuiet(state treasurehunt.State) map[string]interface{} {
	quiet := map[string]interface{}{"pt": 0, "xy": 0}
	if state.Quiet[0] {
		quiet["pt"] = 1
	}
	if state.Quiet[1] {
		quiet["xy"] = 1
	}
	return quiet
}

func (h *Handler) showHunt(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	state, err := h.hunt.View(ctx.Context, character.ID)
	if err != nil {
		return nil, err
	}
	gone := make([]interface{}, len(state.Gone))
	for i, cell := range state.Gone {
		gone[i] = cell
	}
	board := map[string]interface{}{
		"nullGridMapData": map[string]interface{}{}, "haveGo": gone, "atGridNum": state.Cell,
		"ptSZnum": state.Plain, "xySZnum": state.Lucky, "allSZBuyNum": state.Bought, "check": huntQuiet(state),
	}
	hold := map[string]interface{}{"flag": state.Effect == 0, "type": state.Effect}
	auto := map[string]interface{}{"play": state.Auto > 0}
	if err := ctx.Connection.SendCallback("onSecretTreasureHuntGetData", board, hold, auto); err != nil {
		return nil, err
	}
	if state.Effect != 0 {
		h.freeHuntLater(character.ID, state)
	}
	if state.Moving {
		return h.stopHunt(ctx, character, args)
	}
	return nil, nil
}

func (h *Handler) rollHunt(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	steps, err := h.hunt.Roll(ctx.Context, character.ID)
	return h.huntSteps(ctx, character.ID, steps, err)
}

func (h *Handler) chooseHunt(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	numbers, err := fairNumbers(args, 1)
	if err != nil {
		return nil, err
	}
	steps, err := h.hunt.Choose(ctx.Context, character.ID, numbers[0])
	return h.huntSteps(ctx, character.ID, steps, err)
}

func (h *Handler) huntSteps(ctx *rtmp.RPCContext, characterID int64, steps int, err error) (interface{}, error) {
	if err != nil {
		_, _ = h.refuseHunt(ctx, characterID, err)
	}
	return map[string]interface{}{"num": steps}, nil
}

func (h *Handler) buyHuntDice(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	numbers, err := fairNumbers(args, 2)
	if err != nil {
		return nil, err
	}
	die, count := numbers[0], numbers[1]
	if count < 1 || count > treasurehunt.DailyBuys {
		return h.refuseHunt(ctx, character.ID, treasurehunt.ErrLimit)
	}
	price := treasurehunt.PlainGold
	if die == treasurehunt.Lucky {
		price = treasurehunt.LuckyGold
	}
	var state treasurehunt.State
	err = h.payGame(ctx, character, price*count, func() (err error) {
		state, err = h.hunt.Buy(ctx.Context, character.ID, die, count)
		return err
	})
	if err != nil {
		return h.refuseHunt(ctx, character.ID, err)
	}
	return nil, ctx.Connection.SendCallback("onSetSecTreaHuntSZnum", huntDice(state))
}

func (h *Handler) quietHunt(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	numbers, err := fairNumbers(args, 2)
	if err != nil {
		return nil, err
	}
	state, err := h.hunt.SetQuiet(ctx.Context, character.ID, numbers[0], numbers[1] == 1)
	if err != nil {
		return h.refuseHunt(ctx, character.ID, err)
	}
	return nil, ctx.Connection.SendCallback("onSetSecTreaHuntIfCheck", huntQuiet(state))
}

func (h *Handler) priceHuntRescue(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	state, err := h.hunt.View(ctx.Context, character.ID)
	if err != nil {
		return nil, err
	}
	if state.Effect == 0 {
		return nil, ctx.Connection.SendCallback("onSetSecTreaHuntCanPlay", true, 0)
	}
	return nil, ctx.Connection.SendCallback("onSetSecTreaHuntJieChuGold", h.hunt.RescuePrice(state))
}

func (h *Handler) payHuntRescue(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	state, err := h.hunt.View(ctx.Context, character.ID)
	if err != nil {
		return nil, err
	}
	if state.Effect != 0 {
		err = h.payGame(ctx, character, h.hunt.RescuePrice(state), func() error {
			_, err := h.hunt.Release(ctx.Context, character.ID)
			return err
		})
		if err != nil && !errors.Is(err, treasurehunt.ErrFree) {
			return h.refuseHunt(ctx, character.ID, err)
		}
	}
	return h.refreshHuntHold(ctx, character, args)
}

func (h *Handler) refreshHuntHold(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	state, err := h.hunt.View(ctx.Context, character.ID)
	if err != nil {
		return nil, err
	}
	return nil, ctx.Connection.SendCallback("onSetSecTreaHuntCanPlay", state.Effect == 0, state.Effect)
}

func (h *Handler) freeHuntLater(characterID int64, state treasurehunt.State) {
	if state.Auto > 0 {
		return
	}
	time.AfterFunc(time.Until(time.UnixMilli(state.Until))+time.Second, func() {
		conn := h.huntConnection(characterID)
		if conn == nil {
			return
		}
		now, err := h.hunt.View(context.Background(), characterID)
		if err != nil || now.Effect != 0 {
			return
		}
		_ = conn.SendCallback("onSetSecTreaHuntCanPlay", true, 0)
	})
}

func (h *Handler) huntConnection(characterID int64) *rtmp.Connection {
	if h.rtmpServer == nil {
		return nil
	}
	return h.rtmpServer.GetConnectionByCharacterID(strconv.FormatInt(characterID, 10))
}

func (h *Handler) rankHunt(board, callback, column string, lowest bool) fairPlay {
	return func(ctx *rtmp.RPCContext, _ *domainchar.Character, _ []interface{}) (interface{}, error) {
		entries, err := h.scores.Top(ctx.Context, board, h.scores.Week(), lowest)
		if err != nil {
			return nil, err
		}
		rows := make([]interface{}, len(entries))
		for i, entry := range entries {
			rows[i] = map[string]interface{}{"rank": i + 1, "name": entry.Name, column: entry.Score}
		}
		return nil, ctx.Connection.SendCallback(callback, rows)
	}
}
