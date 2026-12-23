// Open-sourced by BaoLT

// Decoration shapes of the character panel. Every call answers with the whole decoInfo object; a refused
// one tells the player why and answers with nothing, which leaves the panel as it was.
package dress

import (
	"errors"

	appdress "mcgame-server/internal/application/dress"
	"mcgame-server/internal/infrastructure/rtmp"
	"mcgame-server/internal/presentation/rtmp/utils"

	"go.uber.org/zap"
)

type decoAction func(ctx *rtmp.RPCContext, charID int64, numbers []int) (*appdress.DecoHoleState, error)

func (h *Handler) registerDecoShows(dispatcher *rtmp.RPCDispatcher) {
	wear := func(on bool) decoAction {
		return func(ctx *rtmp.RPCContext, charID int64, n []int) (*appdress.DecoHoleState, error) {
			return h.decoHoleService.WearShow(ctx.Context, charID, n[0], n[1], on)
		}
	}
	visible := func(on bool) decoAction {
		return func(ctx *rtmp.RPCContext, charID int64, n []int) (*appdress.DecoHoleState, error) {
			return h.decoHoleService.SetShowVisible(ctx.Context, charID, n[0], on)
		}
	}
	dispatcher.Register("activeDecoShow", h.decoCall(2, h.buyDecoShow))
	dispatcher.Register("equipDecoShow", h.decoCall(2, wear(true)))
	dispatcher.Register("equipOffDecoShow", h.decoCall(2, wear(false)))
	dispatcher.Register("showDecoShow", h.decoCall(1, visible(true)))
	dispatcher.Register("hideDecoShow", h.decoCall(1, visible(false)))
	dispatcher.Register("changeShowLvl", h.decoCall(2, func(ctx *rtmp.RPCContext, charID int64, n []int) (*appdress.DecoHoleState, error) {
		return h.decoHoleService.SetShowLook(ctx.Context, charID, n[1], n[0])
	}))
	dispatcher.Register("updateActiveDecoShow", h.decoCall(0, func(ctx *rtmp.RPCContext, charID int64, _ []int) (*appdress.DecoHoleState, error) {
		return h.decoHoleService.GetDecoHoleState(ctx.Context, charID)
	}))
}

func (h *Handler) decoCall(count int, action decoAction) rtmp.HandlerFunc {
	return func(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
		charID, ok := h.characterID(ctx)
		if !ok || h.decoHoleService == nil || len(args) < count {
			return nil, nil
		}
		numbers := make([]int, count)
		for i := range numbers {
			number, ok := toInt64(args[i])
			if !ok || number <= 0 {
				return nil, nil
			}
			numbers[i] = int(number)
		}
		state, err := action(ctx, charID, numbers)
		if err != nil {
			h.logger.Warn("decoration shape change refused", zap.Int64("character_id", charID), zap.Error(err))
			_ = ctx.Connection.SendCallback("onSystemSay", decoRefusal(err))
			return nil, nil
		}
		return appdress.DecoHoleStateToWire(charID, state), nil
	}
}

func decoRefusal(err error) string {
	switch {
	case errors.Is(err, appdress.ErrDecoShowNoGold):
		return "Không đủ vàng"
	case errors.Is(err, appdress.ErrDecoShowOwned):
		return "Hình dạng này đã được kích hoạt"
	case errors.Is(err, appdress.ErrDecoShowNotOwned):
		return "Hình dạng này chưa được kích hoạt"
	case errors.Is(err, appdress.ErrDecoShowNotSold):
		return "Hình dạng này chỉ nhận được thông qua sự kiện"
	case errors.Is(err, appdress.ErrDecoShowLook):
		return "Cấp Hồn Khí chưa đủ để dùng hình dạng này"
	default:
		return "Không thể thực hiện, vui lòng thử lại"
	}
}

func (h *Handler) buyDecoShow(ctx *rtmp.RPCContext, charID int64, numbers []int) (*appdress.DecoHoleState, error) {
	state, gold, err := h.decoHoleService.ActivateShow(ctx.Context, charID, numbers[0], numbers[1])
	if err != nil {
		return nil, err
	}
	_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"gold": gold})
	h.refreshDecoStats(ctx, charID)
	return state, nil
}

func (h *Handler) refreshDecoStats(ctx *rtmp.RPCContext, charID int64) {
	stats, ok := h.itemService.(utils.StatRefreshService)
	if !ok || h.characters == nil {
		return
	}
	char, err := h.characters.GetCharacter(ctx.Context, charID)
	if err != nil {
		h.logger.Warn("stats not refreshed after a decoration change", zap.Int64("character_id", charID), zap.Error(err))
		return
	}
	utils.SendInitViewProp(ctx, stats, char)
}
