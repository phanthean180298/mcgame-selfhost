// FindBackPanel ("Phần thưởng Hồi phục") calls: the list of missed daily quests and the seven ways to buy them back.
package quest

import (
	"context"

	appquest "mcgame-server/internal/application/quest"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"

	"go.uber.org/zap"
)

func (h *Handler) registerFindBack(dispatcher *rtmp.RPCDispatcher) {
	dispatcher.Register("getFindBackData", h.GetFindBackData)
	kinds := map[string]string{
		"findBackXiuXing": appquest.FindBackPracticeKind,
		"findBackXueYuan": appquest.FindBackClassKind,
		"findBackChongWu": appquest.FindBackPetKind,
		"findBackPanJun":  appquest.FindBackOrderKind,
		"findBackFeiMo":   appquest.FindBackDemonKind,
	}
	for method, kind := range kinds {
		dispatcher.Register(method, h.findBack(func(ctx context.Context, charID int64, pay, _ int) (*appquest.FindBackResult, error) {
			return h.questService.FindBack(ctx, charID, kind, pay)
		}))
	}
	dispatcher.Register("findBackXuanShangFree", h.findBack(func(ctx context.Context, charID int64, pay, _ int) (*appquest.FindBackResult, error) {
		return h.questService.FindBackBounties(ctx, charID, pay)
	}))
	dispatcher.Register("findBackXuanShangByBanner", h.findBack(h.questService.FindBackBountiesByBanner))
}

func (h *Handler) GetFindBackData(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	data, err := h.questService.FindBackData(ctx.Context, characterID)
	if err != nil {
		_ = ctx.Connection.SendCallback("onRedMsg", err.Error())
		return nil, nil
	}
	return data, nil
}

type findBackCall func(ctx context.Context, charID int64, pay, banner int) (*appquest.FindBackResult, error)

func (h *Handler) findBack(call findBackCall) func(*rtmp.RPCContext, []interface{}) (interface{}, error) {
	return func(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
		characterID, err := currentCharacterID(ctx)
		if err != nil {
			return nil, err
		}
		if len(args) < 1 {
			return nil, nil
		}
		pay, err := parseIntArg(args[0])
		if err != nil {
			return nil, nil
		}
		banner := -1
		if len(args) > 1 {
			if banner, err = parseIntArg(args[1]); err != nil {
				return nil, nil
			}
		}
		res, err := call(ctx.Context, characterID, pay, banner)
		if err != nil {
			h.logger.Warn("find back refused", zap.Int64("character_id", characterID), zap.Error(err))
			_ = ctx.Connection.SendCallback("onRedMsg", err.Error())
			return nil, nil
		}
		h.sendFindBack(ctx, characterID, res)
		return map[string]interface{}{"type": res.ClientType, "num": res.Num, "exp": res.Exp, "refresh": res.Refresh, "color": res.Color}, nil
	}
}

func (h *Handler) sendFindBack(ctx *rtmp.RPCContext, characterID int64, res *appquest.FindBackResult) {
	_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"money": res.Char.Money, "gold": res.Char.Gold})
	sendUsedItem(ctx, res.Banner)
	h.sendGainedExp(ctx, res.Char, res.PlayerExp, res.OldLevel, res.LevelUp)
	if res.PetChanged && h.petService != nil {
		if pet, err := h.petService.GetActivePet(ctx.Context, characterID); err == nil && pet != nil {
			sendQuestPetRewardCallbacks(ctx.Connection, pet, res.PetLevelUp)
		}
	}
}

func (h *Handler) sendGainedExp(ctx *rtmp.RPCContext, char *domainchar.Character, exp int64, oldLevel int, levelUp bool) {
	if exp <= 0 {
		return
	}
	if h.itemService != nil {
		h.itemService.ApplyCharacterElementState(ctx.Context, char)
		h.itemService.ApplyCharacterMakerSetState(ctx.Context, char)
		bonuses := h.itemService.AggregateEquipmentStats(ctx.Context, char.ID)
		rtmputils.SendExpAndLevelUpCallbacksWithEquipment(ctx.Connection, char, exp, levelUp, &bonuses)
	} else {
		rtmputils.SendExpAndLevelUpCallbacks(ctx.Connection, char, exp, levelUp)
	}
	if levelUp && h.eventBus != nil {
		h.eventBus.EmitLevelUp(ctx.Context, char.ID, oldLevel, char.Level)
	}
}

func sendUsedItem(ctx *rtmp.RPCContext, used *item.Item) {
	if used == nil {
		return
	}
	if used.StackCount <= 0 {
		_ = ctx.Connection.SendCallback("onDelCharactorSlot", float64(used.ID), float64(used.CalculateSID()))
		return
	}
	_ = ctx.Connection.SendCallback("onUpChaSlotStackNum", float64(used.ID), float64(used.StackCount), float64(used.CalculateSID()))
}
