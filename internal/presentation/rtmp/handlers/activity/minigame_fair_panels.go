// Open-sourced by BaoLT

// Magic Fair games that answer each call with the whole panel: Magic Cube, Weighing Master and the Farm.
package activity

import (
	"context"

	"mcgame-server/internal/application/minigame"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/rtmp"
)

func (h *Handler) registerFairPanels(dispatcher *rtmp.RPCDispatcher) {
	for method, play := range map[string]fairPlay{
		"getMagicCubeData": func(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
			cube, err := h.minigames.Cube(ctx.Context, character.ID)
			return cubeData(cube), err
		},
		"moveMagicCubeByClient":    h.turnCube,
		"replaceMagicCube":         h.swapCubeCell,
		"addmoveMagicCubeTimes":    h.buyCube(minigame.CubeMoveGold, (*minigame.Service).AddCubeMove),
		"changeMagicCube":          h.buyCube(minigame.CubePickGold, (*minigame.Service).PickCubeSpare),
		"endMagicCubeGame":         h.finishCube,
		"getWeightMasterData":      h.showStones,
		"addStoneToSteelyard":      h.addStone,
		"removeStoneFromSteelyard": h.removeStone,
		"addWeightMasterTimes":     h.buyStones(minigame.StoneShovelGold, (*minigame.Service).AddShovel),
		"seeTheTrueWeight":         h.buyStones(minigame.StonePeekGold, (*minigame.Service).PeekWeight),
		"endWeightMasterGame":      h.finishStones,
		"getFarmMasterData":        h.showFarm,
		"openUpWasteland":          h.stepFarm((*minigame.Service).PlantCarrot),
		"clearRock":                h.stepFarm((*minigame.Service).BlastRock),
		"addFarmMasterTimes":       h.buyDynamite,
		"endFarmMaster":            h.finishFarm,
	} {
		dispatcher.Register(method, h.fairHandler(method, play))
	}
}

func cubeData(cube minigame.Cube) map[string]interface{} {
	state := 1
	if cube.Done {
		state = 0
	}
	shown := func(side [3][3]int) []interface{} {
		rows := make([]interface{}, len(side))
		for i, row := range side {
			rows[i] = []int{row[0], row[1], row[2]}
		}
		return rows
	}
	return map[string]interface{}{
		"lastNum": cube.Moves, "totalNum": cube.Total, "state": state, "score": cube.Score(), "replaceCube": cube.Spare,
		"middle": shown(cube.Middle), "left": shown(cube.Left), "right": shown(cube.Right),
		"top": shown(cube.Top), "bottom": shown(cube.Bottom),
	}
}

func (h *Handler) answerCube(ctx *rtmp.RPCContext, character *domainchar.Character, err error) (interface{}, error) {
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
	}
	cube, err := h.minigames.Cube(ctx.Context, character.ID)
	if err != nil {
		return nil, err
	}
	return cubeData(cube), nil
}

func (h *Handler) turnCube(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	turn, err := fairNumbers(args, 3)
	if err != nil {
		return nil, err
	}
	_, err = h.minigames.TurnCube(ctx.Context, character.ID, turn[0], turn[1], turn[2])
	return h.answerCube(ctx, character, err)
}

func (h *Handler) swapCubeCell(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	cell, err := fairNumbers(args, 2)
	if err != nil {
		return nil, err
	}
	err = h.payGame(ctx, character, minigame.CubeCellGold, func() error {
		_, err := h.minigames.SwapCubeCell(ctx.Context, character.ID, cell[0], cell[1])
		return err
	})
	return h.answerCube(ctx, character, err)
}

type cubeChange func(*minigame.Service, context.Context, int64) (minigame.Cube, error)

func (h *Handler) buyCube(gold int, buy cubeChange) fairPlay {
	return func(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
		err := h.payGame(ctx, character, gold, func() error {
			_, err := buy(h.minigames, ctx.Context, character.ID)
			return err
		})
		return h.answerCube(ctx, character, err)
	}
}

func (h *Handler) finishCube(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	cube, err := h.minigames.FinishCube(ctx.Context, character.ID)
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return cube.Score(), nil
	}
	h.payFair(ctx, character, cube.Score())
	return cube.Score(), nil
}

func stonesData(stones minigame.Stones) map[string]interface{} {
	state, score := 1, 0
	if stones.Done {
		state, score = 0, stones.Score()
	}
	return map[string]interface{}{
		"steelyardArr": stones.Kinds, "targetWeight": stones.Target, "steelyardWeight": stones.Weight(),
		"openFlag": stones.Revealed, "state": state, "stoneNum": stones.Count(),
		"lastNum": stones.Shovels, "totalNum": stones.Total, "score": score,
	}
}

func (h *Handler) answerStones(ctx *rtmp.RPCContext, character *domainchar.Character, err error) (interface{}, error) {
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
	}
	return h.showStones(ctx, character, nil)
}

func (h *Handler) showStones(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	stones, err := h.minigames.Stones(ctx.Context, character.ID)
	if err != nil {
		return nil, err
	}
	return stonesData(stones), nil
}

func (h *Handler) addStone(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	kind, err := fairNumbers(args, 1)
	if err != nil {
		return nil, err
	}
	_, err = h.minigames.AddStone(ctx.Context, character.ID, kind[0])
	return h.answerStones(ctx, character, err)
}

func (h *Handler) removeStone(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	stone, err := fairNumbers(args, 2)
	if err != nil {
		return nil, err
	}
	_, err = h.minigames.RemoveStone(ctx.Context, character.ID, stone[1])
	return h.answerStones(ctx, character, err)
}

type stonesChange func(*minigame.Service, context.Context, int64) (minigame.Stones, error)

func (h *Handler) buyStones(gold int, buy stonesChange) fairPlay {
	return func(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
		err := h.payGame(ctx, character, gold, func() error {
			_, err := buy(h.minigames, ctx.Context, character.ID)
			return err
		})
		return h.answerStones(ctx, character, err)
	}
}

func (h *Handler) finishStones(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	stones, err := h.minigames.FinishStones(ctx.Context, character.ID)
	if err == nil {
		h.payFair(ctx, character, stones.Score())
	}
	return h.answerStones(ctx, character, err)
}

func (h *Handler) showFarm(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	farm, err := h.minigames.Farm(ctx.Context, character.ID)
	if err != nil {
		return nil, err
	}
	return map[string]interface{}{
		"map": farm.Shown(), "dir": farm.Facing, "pos": []int{farm.Row, farm.Column},
		"lastNum": farm.Dynamite, "totalNum": farm.Total, "score": farm.Score(),
	}, nil
}

func (h *Handler) stepFarm(step func(*minigame.Service, context.Context, int64, int, int) (minigame.Farm, error)) fairPlay {
	return func(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
		cell, err := fairNumbers(args, 2)
		if err != nil {
			return nil, err
		}
		if _, err := step(h.minigames, ctx.Context, character.ID, cell[0], cell[1]); err != nil {
			h.refuseGame(ctx, character.ID, err)
		}
		return h.showFarm(ctx, character, nil)
	}
}

func (h *Handler) buyDynamite(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	farm := minigame.Farm{}
	err := h.payGame(ctx, character, minigame.FarmBlastGold, func() (err error) {
		farm, err = h.minigames.AddDynamite(ctx.Context, character.ID)
		return err
	})
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return nil, nil
	}
	return map[string]interface{}{"cnum": farm.Dynamite, "lnum": farm.Total}, nil
}

func (h *Handler) finishFarm(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	farm, err := h.minigames.FinishFarm(ctx.Context, character.ID)
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return farm.Score(), nil
	}
	h.payFair(ctx, character, farm.Score())
	return farm.Score(), nil
}
