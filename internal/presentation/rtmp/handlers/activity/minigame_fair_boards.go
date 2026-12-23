// Open-sourced by BaoLT

// Magic Fair games that send their results as pushes: Horse Race, Alchemist and Water Pipes.
package activity

import (
	"slices"
	"strconv"

	"mcgame-server/internal/application/minigame"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	fairPlaying = 1
	fairOver    = 2
)

func (h *Handler) registerFairBoards(dispatcher *rtmp.RPCDispatcher) {
	for method, play := range map[string]fairPlay{
		"summerGameHorseRace":   h.showHorse,
		"horseRaceGo":           h.runHorse,
		"horseCrash":            h.sprintHorse,
		"horseRaceGetAward":     h.finishHorse,
		"summerGameDiabetes":    h.showGems,
		"diabetesMoveBox":       h.swapGems,
		"diabetesBuy":           h.buyGemMove,
		"diabetesRefresh":       h.mixGems,
		"diaBetesGetAward":      h.finishGems,
		"summerGameWasteland":   h.showPipes,
		"wastelandSetBox":       h.layPipe,
		"wastelandChangeBox":    h.swapPipe,
		"wastelandBuy":          h.buyPipe,
		"wastelandGetAward":     h.finishPipes,
		"wastelandGetRankAward": h.noFairRank,
		"diabetesGetRankAward":  h.noFairRank,
		"horseRaceGetRankAward": h.noFairRank,
	} {
		dispatcher.Register(method, h.fairHandler(method, play))
	}
}

func (h *Handler) noFairRank(ctx *rtmp.RPCContext, _ *domainchar.Character, _ []interface{}) (interface{}, error) {
	return nil, ctx.Connection.SendCallback("onSystemSay", "Thưởng xếp hạng chưa mở")
}

func fairState(over bool) int {
	if over {
		return fairOver
	}
	return fairPlaying
}

func horseEaten(horse minigame.Horse) map[string]interface{} {
	eaten := map[string]interface{}{}
	for lane, cells := range horse.Eaten {
		shown := map[string]interface{}{}
		for cell := range cells {
			shown[strconv.Itoa(cell)] = true
		}
		eaten[strconv.Itoa(lane+1)] = shown
	}
	return eaten
}

func (h *Handler) showHorse(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	horse, err := h.minigames.Horse(ctx.Context, character.ID)
	if err != nil {
		return nil, err
	}
	data := map[string]interface{}{
		"flag": !horse.Paid,
		"data": map[string]interface{}{
			"type": horse.Track, "index": horse.Cell, "line": horse.Lane, "speed": horse.Speed, "step": horse.Rounds,
			"state": fairState(horse.Done), "score": horse.Score(), "eats": horseEaten(horse), "data": []interface{}{},
		},
	}
	return data, ctx.Connection.SendCallback("onHorseRaceGetData", data)
}

func (h *Handler) runHorse(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	if len(args) == 0 {
		return nil, pkgerrors.ErrInvalidInput
	}
	list, _ := args[0].([]interface{})
	commands, err := fairNumbers(list, 2)
	if err != nil {
		return nil, err
	}
	horse, steps, err := h.minigames.RunHorse(ctx.Context, character.ID, commands)
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return nil, ctx.Connection.SendCallback("onHorseRaceGo", nil)
	}
	shown := make([]interface{}, len(steps))
	for i, step := range steps {
		shown[i] = map[string]interface{}{
			"type": step.Kind, "num": step.Cells, "line1": step.LaneFrom, "line2": step.LaneTo,
			"speed1": step.SpeedFrom, "speed2": step.SpeedTo,
			"mc_stone": step.Stone, "mc_pit": step.Pit, "mc_radish": step.Radish,
		}
	}
	return nil, ctx.Connection.SendCallback("onHorseRaceGo", map[string]interface{}{
		"flag": true, "steps": shown, "state": fairState(horse.Done), "score": horse.Score(), "eats": horseEaten(horse),
	})
}

func (h *Handler) sprintHorse(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	err := h.payGame(ctx, character, minigame.HorseSprintFee, func() error {
		_, err := h.minigames.SprintHorse(ctx.Context, character.ID)
		return err
	})
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
	}
	return err == nil, nil
}

func (h *Handler) finishHorse(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	horse, err := h.minigames.FinishHorse(ctx.Context, character.ID)
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return nil, nil
	}
	h.payFair(ctx, character, horse.Score())
	return map[string]interface{}{"flag": true}, nil
}

func gemBoard(board []minigame.Gem) []interface{} {
	shown := make([]interface{}, len(board))
	for i, gem := range board {
		num := 1
		if gem.Twice {
			num = 2
		}
		shown[i] = map[string]interface{}{"type": gem.Kind, "index": i, "bomb": gem.Bomb, "num": num}
	}
	return shown
}

func gemSteps(steps []minigame.GemStep) []interface{} {
	shown := make([]interface{}, len(steps))
	for i, step := range steps {
		shown[i] = map[string]interface{}{"data": gemBoard(step.Board), "score": step.Points, "remove": step.Removed}
	}
	return shown
}

func gemsData(gems minigame.Gems) map[string]interface{} {
	return map[string]interface{}{
		"leftNum": gems.Left, "score": gems.Points, "state": fairState(gems.Done), "data": gemBoard(gems.Board),
	}
}

func (h *Handler) showGems(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	gems, err := h.minigames.Gems(ctx.Context, character.ID)
	if err != nil {
		return nil, err
	}
	return nil, ctx.Connection.SendCallback("onDiabetesGetData", map[string]interface{}{"flag": !gems.Done, "data": gemsData(gems)})
}

func (h *Handler) swapGems(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	places, err := fairNumbers(args, 2)
	if err != nil {
		return nil, err
	}
	_, steps, err := h.minigames.SwapGems(ctx.Context, character.ID, places[0], places[1])
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return h.showGems(ctx, character, nil)
	}
	return nil, ctx.Connection.SendCallback("onDiabetesMoveBox", map[string]interface{}{"flag": true, "steps": gemSteps(steps)})
}

func (h *Handler) buyGemMove(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	gems := minigame.Gems{}
	err := h.payGame(ctx, character, minigame.GemMoveGold, func() (err error) {
		gems, err = h.minigames.AddGemMove(ctx.Context, character.ID)
		return err
	})
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return nil, nil
	}
	return map[string]interface{}{"flag": true, "num": gems.Left}, nil
}

func (h *Handler) mixGems(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	gems, err := h.minigames.MixGems(ctx.Context, character.ID)
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return nil, nil
	}
	return map[string]interface{}{"flag": true, "data": gemsData(gems)}, nil
}

func (h *Handler) finishGems(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	gems, err := h.minigames.FinishGems(ctx.Context, character.ID)
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return nil, nil
	}
	h.payFair(ctx, character, gems.Score())
	return nil, ctx.Connection.SendCallback("onDiabetesGetAward", map[string]interface{}{"flag": true})
}

func pipeCells(pipes minigame.Pipes) []interface{} {
	shown := make([]interface{}, len(pipes.Cells))
	for i, kind := range pipes.Cells {
		shown[i] = map[string]interface{}{"type": kind, "covered": slices.Contains(pipes.Wet, i)}
	}
	return shown
}

func (h *Handler) showPipes(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	pipes, err := h.minigames.Pipes(ctx.Context, character.ID)
	if err != nil {
		return nil, err
	}
	return nil, ctx.Connection.SendCallback("onWastelandGetData", map[string]interface{}{
		"flag": !pipes.Done,
		"data": map[string]interface{}{
			"queue": []int{pipes.Next}, "data": pipeCells(pipes), "score": pipes.Score(), "state": fairState(pipes.Done),
		},
	})
}

func (h *Handler) showPipe(ctx *rtmp.RPCContext, character *domainchar.Character, pipes minigame.Pipes, cell int, err error) (interface{}, error) {
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return nil, nil
	}
	return nil, ctx.Connection.SendCallback("onWastelandSetBox", map[string]interface{}{
		"flag": true, "queue": []int{pipes.Next}, "index": cell, "type": pipes.Cells[cell],
	})
}

func (h *Handler) layPipe(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	cells, err := fairNumbers(args, 1)
	if err != nil {
		return nil, err
	}
	pipes, err := h.minigames.LayPipe(ctx.Context, character.ID, cells[0])
	return h.showPipe(ctx, character, pipes, cells[0], err)
}

func (h *Handler) swapPipe(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	cells, err := fairNumbers(args, 1)
	if err != nil {
		return nil, err
	}
	pipes := minigame.Pipes{}
	err = h.payGame(ctx, character, minigame.PipeSwapGold, func() (err error) {
		pipes, err = h.minigames.SwapPipe(ctx.Context, character.ID, cells[0])
		return err
	})
	return h.showPipe(ctx, character, pipes, cells[0], err)
}

func (h *Handler) buyPipe(ctx *rtmp.RPCContext, _ *domainchar.Character, _ []interface{}) (interface{}, error) {
	_ = ctx.Connection.SendCallback("onSystemSay", "Hãy nhấp vào ống nước đã đặt để đổi, chưa trừ vàng")
	return map[string]interface{}{"flag": true}, nil
}

func (h *Handler) finishPipes(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	pipes, err := h.minigames.FinishPipes(ctx.Context, character.ID)
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return nil, nil
	}
	h.payFair(ctx, character, pipes.Score())
	return nil, ctx.Connection.SendCallback("onWastelandGetAward", map[string]interface{}{
		"flag": true, "data": pipeCells(pipes), "score": pipes.Score(),
	})
}
