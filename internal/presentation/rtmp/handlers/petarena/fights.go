// Open-sourced by BaoLT

package petarena

import (
	"errors"
	"fmt"

	appactivity "mcgame-server/internal/application/activity"
	apppetarena "mcgame-server/internal/application/petarena"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

func arenaRefusal(err error) string {
	switch {
	case errors.Is(err, apppetarena.ErrNotEntered):
		return "Vui lòng báo danh trước"
	case errors.Is(err, apppetarena.ErrNoDuelPet):
		return "Vui lòng đặt pet xuất trận"
	case errors.Is(err, apppetarena.ErrArenaLevel):
		return "Nhân vật cấp 35 trở lên mới được tham gia"
	case errors.Is(err, apppetarena.ErrArenaPet):
		return "Pet xuất trận phải khóa, khác loại và không vượt quá cấp nhân vật 5 cấp"
	case errors.Is(err, apppetarena.ErrNoPurple):
		return "Đội cần ít nhất một pet phẩm chất tím trở lên"
	case errors.Is(err, apppetarena.ErrNoAward):
		return "Tuần trước bạn không có thưởng xếp hạng"
	case errors.Is(err, apppetarena.ErrAwardPaid):
		return "Bạn đã nhận thưởng xếp hạng tuần này"
	case errors.Is(err, apppetarena.ErrNoFightsLeft):
		return "Đã hết lượt khiêu chiến hôm nay"
	case errors.Is(err, apppetarena.ErrMustWait):
		return "Bạn chờ một lát hãy khiêu chiến tiếp"
	case errors.Is(err, apppetarena.ErrMostFights):
		return "Hôm nay không thể tăng thêm lượt khiêu chiến"
	case errors.Is(err, apppetarena.ErrArenaGold):
		return "Không đủ vàng"
	case errors.Is(err, apppetarena.ErrNoOpponent):
		return "Không thể khiêu chiến đối thủ này"
	}
	return "Thao tác chưa thành công, hãy thử lại"
}

func (h *Handler) refuse(ctx *rtmp.RPCContext, characterID int64, err error) {
	h.logger.Warn("pet arena request refused", zap.String("method", ctx.Method), zap.Int64("character_id", characterID), zap.Error(err))
	_ = ctx.Connection.SendCallback("onMidNote", arenaRefusal(err))
}

func (h *Handler) PetArenaFight(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if err := ensureArgs(args, 1); err != nil {
		return nil, err
	}
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	opponentID, err := parseInt64Arg(args[0])
	if err != nil {
		return nil, err
	}
	battle, result, err := h.arenaService.Fight(ctx.Context, characterID, opponentID)
	if err != nil {
		h.refuse(ctx, characterID, err)
		return nil, nil
	}
	if h.diary != nil {
		h.diary.Record(ctx.Context, characterID, appactivity.DiaryPetArena)
	}
	if result.AttackerWon {
		ctx.CountToday("petwin", 1)
	}
	h.logger.Info("Pet arena fight completed",
		zap.Int64("character_id", characterID),
		zap.Int64("opponent_id", opponentID),
		zap.Bool("won", result.AttackerWon))

	payload := map[string]interface{}{
		"guest":  false,
		"g_cid":  opponentID,
		"g_name": h.arenaService.Name(ctx.Context, opponentID),
		"result": mapArenaResult(result.AttackerWon),
		"pnt":    0,
		"bid":    fmt.Sprintf("%d", battle.ID),
	}
	if used, waitEnds, combo, err := h.arenaService.FightState(ctx.Context, characterID); err == nil {
		payload["today"], payload["cd"], payload["maxCombo"] = used, waitEnds, combo
	}
	if enemies, err := h.arenaService.GetEnemies(ctx.Context, characterID); err == nil {
		payload["enemy"] = enemies
	}
	return nil, ctx.Connection.SendCallback("onPetArenaFight", payload)
}

func (h *Handler) PetArenaFightActivity(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return h.PetArenaFight(ctx, args)
}

func (h *Handler) PetFightResult(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if err := ensureArgs(args, 1); err != nil {
		return nil, err
	}

	battleID, err := parseInt64Arg(args[0])
	if err != nil {
		return nil, err
	}

	battle, err := h.arenaService.GetBattle(ctx.Context, battleID)
	if err != nil {
		return rtmp.ErrorToResponse(err), nil
	}

	payload := battle.ToDTO()
	if resultMap, ok := payload["result"].(map[string]interface{}); ok {
		payload["result"] = resultMap["winner"]
	}
	if err := ctx.Connection.SendCallback("onPetFightResult", payload); err != nil {
		h.logger.Warn("Failed to send onPetFightResult callback", zap.Error(err))
	}
	return payload, nil
}

func (h *Handler) AddPetFightNum(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	most, gold, err := h.arenaService.BuyFight(ctx.Context, characterID)
	if err != nil {
		h.refuse(ctx, characterID, err)
		return nil, nil
	}
	_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"gold": gold})
	return nil, ctx.Connection.SendCallback("addArenaNum", map[string]interface{}{"f": true, "max": most})
}

func (h *Handler) ClearArenaCD(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	gold, paid, err := h.arenaService.EndWait(ctx.Context, characterID)
	if err != nil {
		h.refuse(ctx, characterID, err)
		return false, nil
	}
	if paid {
		_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"gold": gold})
	}
	return true, nil
}

func (h *Handler) ReplayPetFight(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if err := ensureArgs(args, 1); err != nil {
		return nil, err
	}

	battleID, err := parseInt64Arg(args[0])
	if err != nil {
		return nil, err
	}

	battle, err := h.arenaService.GetBattle(ctx.Context, battleID)
	if err != nil {
		return rtmp.ErrorToResponse(err), nil
	}

	return map[string]interface{}{
		"battleLog": battle.ToDTO()["battleLog"],
	}, nil
}

func (h *Handler) ReplayPetPVEFight(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return h.ReplayPetFight(ctx, args)
}

func mapArenaResult(attackerWon bool) int {
	if attackerWon {
		return 1
	}
	return 2
}
