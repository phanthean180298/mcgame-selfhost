// TaskSweepPanel calls for "Tự động tu hành" (task 51) and "Tự động thần tu" (task 52). The panel counts the time by
// itself and asks for the end with taskSweepEnd. Closing the panel stops the run (taskSweepCancel).
package quest

import (
	"fmt"

	appquest "mcgame-server/internal/application/quest"
	appstarinstance "mcgame-server/internal/application/starinstance"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

const (
	autoLoopPanelType  = 2
	autoLoopEndedType  = 1
	autoLoopByGoldType = 3
	autoLoopStartMode  = 2
	leastLeftMs        = 2000
	autoLoopTaskName   = "NV Thần Tu"
	autoPracticeName   = "NV Tu Hành"
	autoPracticeTask   = 51
)

func (h *Handler) registerAutoLoop(dispatcher *rtmp.RPCDispatcher) {
	dispatcher.Register("getTaskBattleTime", func(*rtmp.RPCContext, []interface{}) (interface{}, error) {
		return map[string]interface{}{}, nil
	})
	dispatcher.Register("taskSweepSure", h.autoLoopCall(h.startAutoLoop))
	dispatcher.Register("taskSweepEnd", h.autoLoopCall(h.endAutoLoop))
	dispatcher.Register("taskSweepCancel", h.autoLoopCall(h.cancelAutoLoop))
	dispatcher.Register("taskFinishByGold", h.autoLoopCall(h.finishAutoLoopByGold))
	dispatcher.Register("taskSweepLeftTimeCheck", h.AutoLoopGold)
	dispatcher.Register("initTaskSweepPanelByClient", h.OpenPalaceRun)
}

func AutoLoopPanel(view *appquest.AutoLoopView) map[string]interface{} {
	panel := map[string]interface{}{
		"id": view.Task, "taskId": view.Task, "taskIndex": 0, "taskType": autoLoopPanelType, "taskName": autoLoopName(view.Task),
		"battleCount": view.Rounds, "time": view.RoundTime.Milliseconds(), "money": view.Silver, "gold": view.Gold, "needBagNum": view.BagSlots, "st": 0,
	}
	if view.Running {
		whole := int64(view.Rounds) * view.RoundTime.Milliseconds()
		panel["st"] = max(1, min(view.Elapsed.Milliseconds(), whole-leastLeftMs))
	}
	return panel
}

func autoLoopName(taskID int) string {
	if taskID == autoPracticeTask {
		return autoPracticeName
	}
	return autoLoopTaskName
}

type autoLoopStep func(ctx *rtmp.RPCContext, characterID int64, taskID int) (interface{}, error)

func (h *Handler) autoLoopCall(step autoLoopStep) rtmp.HandlerFunc {
	return func(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
		characterID, err := currentCharacterID(ctx)
		if err != nil {
			return nil, err
		}
		if len(args) < 1 {
			return nil, nil
		}
		taskID, err := parseIntArg(args[0])
		if err != nil {
			return nil, nil
		}
		result, err := h.sweepStep(ctx, characterID, taskID, args, step)
		if err != nil {
			return h.refuseSweep(ctx, characterID, taskID, err)
		}
		return result, nil
	}
}

func (h *Handler) sweepStep(ctx *rtmp.RPCContext, characterID int64, taskID int, args []interface{}, step autoLoopStep) (interface{}, error) {
	if h.palaceRuns == nil {
		return step(ctx, characterID, taskID)
	}
	if _, palace := appstarinstance.PalaceOfTask(taskID); palace {
		return h.palaceCall(ctx, characterID, taskID, args)
	}
	running, err := h.palaceRuns.AutoRunning(ctx.Context, characterID)
	if err != nil {
		return nil, err
	}
	if running {
		return nil, appquest.ErrAutoLoopRunning
	}
	return step(ctx, characterID, taskID)
}

func (h *Handler) refuseSweep(ctx *rtmp.RPCContext, characterID int64, taskID int, reason error) (interface{}, error) {
	h.logger.Warn("auto run refused", zap.String("method", ctx.Method), zap.Int64("character_id", characterID), zap.Int("task", taskID), zap.Error(reason))
	return nil, ctx.Connection.SendCallback("onRedMsg", reason.Error())
}

func (h *Handler) startAutoLoop(ctx *rtmp.RPCContext, characterID int64, taskID int) (interface{}, error) {
	char, err := h.questService.StartAutoLoop(ctx.Context, characterID, taskID)
	if err != nil {
		return nil, err
	}
	_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"money": char.Money})
	return map[string]interface{}{"id": taskID, "taskId": taskID, "taskName": autoLoopName(taskID)}, nil
}

func (h *Handler) endAutoLoop(ctx *rtmp.RPCContext, characterID int64, _ int) (interface{}, error) {
	result, err := h.questService.StopAutoLoop(ctx.Context, characterID, true)
	if err != nil {
		return nil, err
	}
	if result.Left > 0 {
		return nil, ctx.Connection.SendCallback("onEndBattle", map[string]interface{}{"flag": false, "leftTime": int(result.Left.Seconds()) + 1})
	}
	return nil, h.sendAutoLoopEnd(ctx, result, autoLoopEndedType)
}

func (h *Handler) cancelAutoLoop(ctx *rtmp.RPCContext, characterID int64, _ int) (interface{}, error) {
	result, err := h.questService.StopAutoLoop(ctx.Context, characterID, false)
	if err != nil {
		return nil, err
	}
	h.sendAutoLoopPay(ctx, result)
	return nil, ctx.Connection.SendCallback("onTaskSweepCancel", map[string]interface{}{"id": result.Task, "taskId": result.Task, "expAdd": float64(result.Exp)})
}

func (h *Handler) finishAutoLoopByGold(ctx *rtmp.RPCContext, characterID int64, taskID int) (interface{}, error) {
	result, err := h.questService.FinishAutoLoopByGold(ctx.Context, characterID, taskID)
	if err != nil {
		return nil, err
	}
	_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"gold": result.Char.Gold})
	return nil, h.sendAutoLoopEnd(ctx, result, autoLoopByGoldType)
}

func (h *Handler) AutoLoopGold(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	gold, err := int64(0), error(nil)
	if h.palaceRuns != nil {
		gold, err = h.palaceRuns.AutoRunGold(ctx.Context, characterID)
	}
	if err == nil && gold == 0 {
		gold, err = h.questService.AutoLoopGold(ctx.Context, characterID)
	}
	if err != nil {
		return nil, err
	}
	return map[string]interface{}{"gold": float64(gold)}, nil
}

func (h *Handler) sendAutoLoopEnd(ctx *rtmp.RPCContext, result *appquest.AutoLoopResult, kind int) error {
	h.sendAutoLoopPay(ctx, result)
	return ctx.Connection.SendCallback("onEndBattle", map[string]interface{}{
		"flag": true, "type": kind, "id": result.Task, "taskId": result.Task, "expAdd": float64(result.Exp),
	})
}

func (h *Handler) sendAutoLoopPay(ctx *rtmp.RPCContext, result *appquest.AutoLoopResult) {
	h.sendGainedExp(ctx, result.Char, result.Exp, result.OldLevel, result.LevelUp)
	sendQuestPetRewardCallbacks(ctx.Connection, result.Pet, result.PetLevelUp)
	if result.Spirit > 0 {
		_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"spirituality": result.Char.Spirituality})
		_ = ctx.Connection.SendCallback("onSystemSay", fmt.Sprintf("Bạn nhận được %d điểm thần tu", result.Spirit))
	}
}
