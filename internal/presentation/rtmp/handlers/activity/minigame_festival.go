// Open-sourced by BaoLT

// Festival games: Memory Cards, Beast Matrix, Gem Power and the Race. The original reward amounts are
// not in the client, so a win pays twice the base experience of the level, and a lost race pays the pet half.
package activity

import (
	"mcgame-server/internal/application/minigame"
	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	festivalWinRate = 2.0
	raceLossRate    = 1.0
	raceSquareRate  = 0.2
	raceSquareBills = 2000
)

func (h *Handler) registerFestival(dispatcher *rtmp.RPCDispatcher) {
	dispatcher.Register("getSmallGameStatus", h.GetSmallGameStatus)
	dispatcher.Register("saveSmallGame", h.SaveSmallGame)
	dispatcher.Register("addSmallGameTime", h.AddSmallGameTime)
	dispatcher.Register("getSmallGameAward", h.GetSmallGameAward)
	dispatcher.Register("getSmallGameStepAward", h.GetSmallGameStepAward)
}

func festivalStatus(game string, f minigame.Festival) map[string]interface{} {
	status := map[string]interface{}{
		"state": true, "playTimes": f.Played(), "playTotalTimes": f.Total(game),
		"winTimes": f.Wins, "lostTimes": f.Losses, "awardFlag": f.Wins, "extend": nil,
	}
	if game != minigame.Race {
		if f.Unclaimed {
			status["awardFlag"] = f.Wins - 1
		}
		return status
	}
	status["awardFlag"] = -1
	if f.Unclaimed {
		status["awardFlag"] = 1
	}
	if f.MyStep > 0 {
		status["extend"] = map[string]interface{}{"myStep": f.MyStep, "pcStep": f.PCStep}
	}
	return status
}

func (h *Handler) festivalCall(ctx *rtmp.RPCContext, args []interface{}, method string) (*domainchar.Character, string, error) {
	character, err := h.gamePlayer(ctx, method)
	if err != nil {
		return nil, "", err
	}
	if len(args) == 0 {
		return nil, "", pkgerrors.ErrInvalidInput
	}
	game, ok := args[0].(string)
	if !ok {
		return nil, "", pkgerrors.ErrInvalidInput
	}
	return character, game, nil
}

func (h *Handler) GetSmallGameStatus(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	character, game, err := h.festivalCall(ctx, args, "GetSmallGameStatus")
	if err != nil {
		return nil, err
	}
	progress, err := h.minigames.Festival(ctx.Context, character.ID, game)
	if err != nil {
		return nil, err
	}
	return festivalStatus(game, progress), nil
}

func (h *Handler) SaveSmallGame(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	character, game, err := h.festivalCall(ctx, args, "SaveSmallGame")
	if err != nil {
		return nil, err
	}
	won := false
	if len(args) > 1 {
		won, _ = args[1].(bool)
	}
	if _, err := h.minigames.FinishFestival(ctx.Context, character.ID, game, won); err != nil {
		h.refuseGame(ctx, character.ID, err)
		return map[string]interface{}{"flag": false}, nil
	}
	return map[string]interface{}{"flag": won}, nil
}

func (h *Handler) AddSmallGameTime(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	character, game, err := h.festivalCall(ctx, args, "AddSmallGameTime")
	if err != nil {
		return nil, err
	}
	price, err := minigame.FestivalPrice(game)
	if err != nil {
		return nil, err
	}
	err = h.payGame(ctx, character, price, func() error {
		_, err := h.minigames.AddFestivalPlay(ctx.Context, character.ID, game)
		return err
	})
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
	}
	return err == nil, nil
}

func (h *Handler) GetSmallGameAward(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	character, game, err := h.festivalCall(ctx, args, "GetSmallGameAward")
	if err != nil {
		return nil, err
	}
	won, err := h.minigames.TakeFestival(ctx.Context, character.ID, game)
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return false, nil
	}
	if !won {
		h.giveGamePetExp(ctx, character.ID, raceLossRate)
		return true, nil
	}
	h.giveMazeExp(ctx, character.ID, festivalWinRate)
	h.giveGamePetExp(ctx, character.ID, festivalWinRate)
	h.giveGameItem(ctx, character.ID, festivalPrize.Row(0).Int("item"), festivalPrize.Row(0).Int("count"))
	return true, nil
}

func (h *Handler) GetSmallGameStepAward(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	character, game, err := h.festivalCall(ctx, args, "GetSmallGameStepAward")
	if err != nil {
		return nil, err
	}
	if game != minigame.Race || len(args) < 4 {
		return nil, pkgerrors.ErrInvalidInput
	}
	mine, okMine := parseIntArg(args[2])
	theirs, okTheirs := parseIntArg(args[3])
	if !okMine || !okTheirs {
		return nil, pkgerrors.ErrInvalidInput
	}
	kind, paid, err := h.minigames.RaceStep(ctx.Context, character.ID, mine, theirs)
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
	}
	answer := map[string]interface{}{"val": 0, "type": domainitem.ItemTypeConsumable, "item": festivalPrize.Row(0).Int("item")}
	if !paid {
		return answer, nil
	}
	switch kind {
	case "exp":
		answer["val"] = int64(float64(baseExp(character.Level)) * raceSquareRate)
		h.giveMazeExp(ctx, character.ID, raceSquareRate)
	case "money":
		answer["val"] = raceSquareBills
		character.MoneyBind += raceSquareBills
		if err := h.characterRepo.Update(ctx.Context, character); err != nil {
			h.logger.Error("race bills not given", zap.Int64("character_id", character.ID), zap.Error(err))
			break
		}
		_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"moneyBind": character.MoneyBind})
	case "goods":
		h.giveGameItem(ctx, character.ID, festivalPrize.Row(0).Int("item"), festivalPrize.Row(0).Int("count"))
	}
	return answer, nil
}
