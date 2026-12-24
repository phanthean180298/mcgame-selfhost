// The prizes of "Ma Binh Giáng Thế". A win is counted before anything is paid, so no win pays twice.
package activity

import (
	"fmt"
	"maps"
	"math/rand/v2"
	"slices"
	"time"

	"mcgame-server/internal/application/outbreak"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/predef"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

const eliteGiftChance = 10

func (h *Handler) payHorde(npc int, roster []int64) {
	gift := rand.IntN(100) < eliteGiftChance
	for _, id := range roster {
		caller := h.callerOf(id)
		if caller == nil {
			h.logger.Warn("horde prize not given, player is away", zap.Int64("character_id", id))
			continue
		}
		h.payHordeWin(caller, id, outbreak.HordePrizeOf(npc, gift, rand.IntN))
	}
}

func (h *Handler) payHordeWin(caller *rtmp.RPCContext, id int64, prize outbreak.HordePrize) {
	character, err := h.characterRepo.FindByID(caller.Context, id)
	if err != nil {
		h.logger.Error("horde prize not given", zap.Int64("character_id", id), zap.Error(err))
		return
	}
	free, err := h.itemService.GetBagRemainingSlots(caller.Context, id)
	if err != nil || free < len(prize.Items) {
		_ = caller.Connection.SendCallback("onSystemSay", fmt.Sprintf("Túi đồ cần còn %d ô trống để nhận thưởng. Lượt này chưa bị tính.", len(prize.Items)))
		return
	}
	now := time.Now()
	vip := character.CurrentPMLevel(now)
	left, paid, err := h.hordeWins.Take(caller.Context, id, now, vip)
	if err != nil {
		h.logger.Error("horde win not counted, no prize given", zap.Int64("character_id", id), zap.Error(err))
		return
	}
	if !paid {
		_ = caller.Connection.SendCallback("onSystemSay", fmt.Sprintf("Hôm nay bạn đã nhận đủ %d lần thưởng Ma Binh", outbreak.PaidWins(now, vip)))
		return
	}
	for _, itemID := range slices.Sorted(maps.Keys(prize.Items)) {
		added, err := h.itemService.AddItemWithBind(caller.Context, id, itemID, domainitem.ItemTypeConsumable, prize.Items[itemID], true)
		if err != nil {
			h.logger.Error("horde item not given", zap.Int64("character_id", id), zap.Int("item_id", itemID), zap.Error(err))
			continue
		}
		h.sendPMGrantedItemCallbacks(caller, id, added, "")
	}
	level := min(max(character.Level, 0), len(predef.BasicGetMoney)-1)
	character.MoneyBind += int64(float64(predef.BasicGetMoney[level]) * prize.Money)
	if err := h.characterRepo.Update(caller.Context, character); err != nil {
		h.logger.Error("horde money not saved", zap.Int64("character_id", id), zap.Error(err))
	} else {
		_ = caller.Connection.SendCallback("onUPP", map[string]interface{}{"moneyBind": character.MoneyBind})
	}
	h.giveMazeExp(caller, id, prize.Exp)
	h.giveMazeBadge(caller, id, prize.Medal)
	_ = caller.Connection.SendCallback("onSystemSay", fmt.Sprintf("Hôm nay còn %d lần nhận thưởng Ma Binh", left))
}
