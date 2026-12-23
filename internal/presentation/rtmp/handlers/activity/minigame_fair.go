// Open-sourced by BaoLT

// Shared parts of the eight games on the Magic Fair panel (activity 63). Each can be finished once a day.
// The original prizes were for rankings and are not in the client, so a finished game pays experience
// to the player and the active pet, in step with its score. Also here: Beast Tamer and Nine Palaces.
package activity

import (
	"mcgame-server/internal/application/minigame"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	fairFullRate   = 3.0
	fairFullScore  = 100
	pairsPlaces    = 16
	fairRankBoards = 3
)

type fairPlay func(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error)

func (h *Handler) registerFair(dispatcher *rtmp.RPCDispatcher) {
	h.registerFairBoards(dispatcher)
	h.registerFairPanels(dispatcher)
	for board, method := range []string{"updateAnniversaryRank", "updateAnniPerRank", "updateAnniversaryCrossRank"} {
		dispatcher.Register(method, h.fairHandler(method, h.showFairRank(board+1)))
	}
	for _, method := range []string{"getAnniversaryAward", "getAnniversaryAwardFinal"} {
		dispatcher.Register(method, h.fairHandler(method, h.noFairRank))
	}
	for method, play := range map[string]fairPlay{
		"getDuiduipengGameInfo":    h.showPairs,
		"minusDuiduipengGame":      h.firstPairCard,
		"checkMatchDuiduipengGame": h.secondPairCard,
		"buyTimesDuiduipengGame":   h.buyPairsTry,
		"getDuiduipengGameAward":   h.finishPairs,
		"getSudokuGameInfo":        h.showSlide,
		"moveTileSudokuGame":       h.moveSlide,
		"buyTimesSudokuGame":       h.buySlideMoves,
		"getSudokuGameAward":       h.finishSlide,
	} {
		dispatcher.Register(method, h.fairHandler(method, play))
	}
}

func (h *Handler) fairHandler(method string, play fairPlay) rtmp.HandlerFunc {
	return func(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
		character, err := h.gamePlayer(ctx, method)
		if err != nil {
			return nil, err
		}
		return play(ctx, character, args)
	}
}

func (h *Handler) showFairRank(board int) fairPlay {
	return func(ctx *rtmp.RPCContext, _ *domainchar.Character, args []interface{}) (interface{}, error) {
		span, err := fairNumbers(args, 1)
		if err != nil {
			return nil, err
		}
		return nil, ctx.Connection.SendCallback("onUpdateAnniRank", map[string]interface{}{
			"type": board + (span[0]-1)*fairRankBoards, "rank": []interface{}{},
		})
	}
}

func fairNumbers(args []interface{}, count int) ([]int, error) {
	numbers := make([]int, count)
	if len(args) < count {
		return nil, pkgerrors.ErrInvalidInput
	}
	for i := range numbers {
		number, ok := parseIntArg(args[i])
		if !ok {
			return nil, pkgerrors.ErrInvalidInput
		}
		numbers[i] = number
	}
	return numbers, nil
}

func (h *Handler) payFair(ctx *rtmp.RPCContext, character *domainchar.Character, score int) {
	rate := fairFullRate * float64(score) / fairFullScore
	if rate <= 0 {
		return
	}
	h.giveMazeExp(ctx, character.ID, rate)
	h.giveGamePetExp(ctx, character.ID, rate)
}

func pairsData(pairs minigame.Pairs) map[string]interface{} {
	cards := make([]interface{}, len(pairs.Cards))
	for i, kind := range pairs.Cards {
		shown := 0
		if pairs.Open[i] {
			shown = 1
		}
		cards[i] = map[string]interface{}{"n": kind, "f": shown}
	}
	return map[string]interface{}{"flag": !pairs.Done, "times": pairs.Left, "score": pairs.Score(), "data": cards}
}

func (h *Handler) showPairs(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	pairs, err := h.minigames.Pairs(ctx.Context, character.ID)
	if err != nil {
		return nil, err
	}
	return nil, ctx.Connection.SendCallback("onDuiduipengGetData", pairsData(pairs))
}

func pairCards(args []interface{}) (first, second int, err error) {
	if len(args) == 0 {
		return 0, 0, pkgerrors.ErrInvalidInput
	}
	picked, ok := args[0].(map[string]interface{})
	if !ok {
		return 0, 0, pkgerrors.ErrInvalidInput
	}
	cards, err := fairNumbers([]interface{}{picked["id1"], picked["id2"]}, 2)
	if err != nil {
		return 0, 0, err
	}
	return cards[0], cards[1], nil
}

func (h *Handler) firstPairCard(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	first, _, err := pairCards(args)
	if err != nil {
		return nil, err
	}
	pairs, err := h.minigames.FirstOfPair(ctx.Context, character.ID, first)
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return nil, ctx.Connection.SendCallback("onCheckMatchDuiduipengGame", map[string]interface{}{
			"flag": false, "times": pairs.Left, "notMatched": map[string]interface{}{"id1": first, "id2": -1},
		})
	}
	return nil, ctx.Connection.SendCallback("onMinusTimeDuiduipengGame", map[string]interface{}{"flag": false, "times": pairs.Left})
}

func (h *Handler) secondPairCard(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	first, second, err := pairCards(args)
	if err != nil {
		return nil, err
	}
	pairs, match, err := h.minigames.SecondOfPair(ctx.Context, character.ID, first, second)
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
	}
	answer := map[string]interface{}{"flag": true, "times": pairs.Left, "notMatched": nil}
	if !match && first >= 0 && first < pairsPlaces {
		answer["notMatched"] = map[string]interface{}{"id1": first, "id2": second}
	}
	return nil, ctx.Connection.SendCallback("onCheckMatchDuiduipengGame", answer)
}

func (h *Handler) buyPairsTry(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	pairs := minigame.Pairs{}
	err := h.payGame(ctx, character, minigame.PairsTryGold, func() (err error) {
		pairs, err = h.minigames.AddPairsTry(ctx.Context, character.ID)
		return err
	})
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return nil, nil
	}
	return nil, ctx.Connection.SendCallback("onbuyTimesDuiduipengGame", map[string]interface{}{"flag": true, "times": pairs.Left})
}

func (h *Handler) finishPairs(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	pairs, err := h.minigames.FinishPairs(ctx.Context, character.ID)
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return nil, nil
	}
	h.payFair(ctx, character, pairs.Score())
	_ = ctx.Connection.SendCallback("onGetDuiduipengGameAward", map[string]interface{}{"score": pairs.Score()})
	return nil, ctx.Connection.SendCallback("onDuiduipengGetData", pairsData(pairs))
}

func slideData(board minigame.Slide) map[string]interface{} {
	return map[string]interface{}{"flag": !board.Done, "times": board.Left, "score": board.Score(), "data": board.Tiles}
}

func (h *Handler) showSlide(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	board, err := h.minigames.Slide(ctx.Context, character.ID)
	if err != nil {
		return nil, err
	}
	return nil, ctx.Connection.SendCallback("onSudokuGetData", slideData(board))
}

func (h *Handler) moveSlide(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	places, err := fairNumbers(args, 1)
	if err != nil {
		return nil, err
	}
	board, tile, err := h.minigames.MoveTile(ctx.Context, character.ID, places[0])
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return h.showSlide(ctx, character, nil)
	}
	return nil, ctx.Connection.SendCallback("onMoveCardSudokuGame", map[string]interface{}{
		"flag": true, "times": board.Left, "clickTileNum": tile, "data": board.Tiles,
	})
}

func (h *Handler) buySlideMoves(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	board := minigame.Slide{}
	err := h.payGame(ctx, character, minigame.SlideMoveGold, func() (err error) {
		board, err = h.minigames.AddSlideMoves(ctx.Context, character.ID)
		return err
	})
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return nil, nil
	}
	return nil, ctx.Connection.SendCallback("onbuyTimesSudokuGame", map[string]interface{}{"flag": true, "times": board.Left})
}

func (h *Handler) finishSlide(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	board, err := h.minigames.FinishSlide(ctx.Context, character.ID)
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return nil, nil
	}
	h.payFair(ctx, character, board.Score())
	return nil, ctx.Connection.SendCallback("onGetSudokuGameAward", map[string]interface{}{"score": board.Score()})
}
