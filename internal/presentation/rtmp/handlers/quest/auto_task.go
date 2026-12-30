// AutoTaskPanel ("Tự động hoàn thành phụ bản") calls. Every step pushes the fresh queue with onAutoTaskLogin.
package quest

import (
	"context"

	"mcgame-server/internal/application/autotask"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

type autoTaskStep func(ctx context.Context, charID int64, id int) (*autotask.Result, error)

func (h *Handler) registerAutoTask(dispatcher *rtmp.RPCDispatcher) {
	if h.autoTask == nil {
		return
	}
	dispatcher.Register("getAutoTaskData", h.GetAutoTaskData)
	dispatcher.Register("autoTaskStart", h.autoTaskStep(h.autoTask.Start))
	dispatcher.Register("autoTaskCancel", h.autoTaskStep(h.autoTask.Cancel))
	dispatcher.Register("autoTaskGetAward", h.autoTaskStep(h.autoTask.Claim))
	dispatcher.Register("autoTaskComplete", h.autoTaskStep(func(ctx context.Context, charID int64, _ int) (*autotask.Result, error) {
		return h.autoTask.View(ctx, charID)
	}))
	dispatcher.Register("autoTaskCompleteByGold", h.AutoTaskCompleteByGold)
}

func (h *Handler) GetAutoTaskData(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	result, err := h.autoTask.View(ctx.Context, characterID)
	if err != nil {
		return nil, err
	}
	return result.Panel, nil
}

func (h *Handler) AutoTaskCompleteByGold(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 2 {
		return nil, nil
	}
	if asking, _ := args[1].(bool); !asking {
		return h.autoTaskStep(h.autoTask.FinishByGold)(ctx, args)
	}
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	id, err := parseIntArg(args[0])
	if err != nil {
		return nil, nil
	}
	price, err := h.autoTask.FinishPrice(ctx.Context, characterID, id)
	if err != nil {
		return nil, err
	}
	return float64(price), nil
}

func (h *Handler) autoTaskStep(step autoTaskStep) func(*rtmp.RPCContext, []interface{}) (interface{}, error) {
	return func(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
		characterID, err := currentCharacterID(ctx)
		if err != nil {
			return nil, err
		}
		if len(args) < 1 {
			return nil, nil
		}
		id, err := parseIntArg(args[0])
		if err != nil {
			return nil, nil
		}
		result, err := step(ctx.Context, characterID, id)
		if err != nil {
			h.logger.Warn("auto task refused", zap.Int64("character_id", characterID), zap.Int("dungeon", id), zap.Error(err))
			_ = ctx.Connection.SendCallback("onRedMsg", err.Error())
			return nil, nil
		}
		_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{
			"money": result.Char.Money, "moneyBind": result.Char.MoneyBind, "gold": result.Char.Gold,
		})
		for _, used := range result.Used {
			sendUsedItem(ctx, used)
		}
		h.sendGainedExp(ctx, result.Char, result.Exp, result.OldLevel, result.LevelUp)
		_ = ctx.Connection.SendCallback("onAutoTaskLogin", result.Panel)
		return nil, nil
	}
}
