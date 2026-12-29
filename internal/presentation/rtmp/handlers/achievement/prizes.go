// Open-sourced by BaoLT

// Gives the rewards an achievement names. Room for items and medals is looked at before the reward counts as taken, and
// a reward of which nothing could be given is opened again, so a full bag never costs a reward.
package achievement

import (
	"context"
	"fmt"

	appachievement "mcgame-server/internal/application/achievement"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/infrastructure/rtmp"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	titleAward   = 2
	itemTable    = 28
	noBagRoom    = "Túi không đủ chỗ, hãy chừa %d ô trống rồi nhận thưởng"
	noMedalRoom  = "Túi ấn chương đã đầy, hãy dọn bớt rồi nhận thưởng"
	systemIsBusy = "Hệ thống đang bận, hãy thử lại sau"
)

func (h *Handler) rewardsOf(template *models.AchievementTemplate) []appachievement.Reward {
	if template.RewardType != nil {
		return nil
	}
	if prizes := appachievement.RewardsOf(int(template.ID)); len(prizes) > 0 {
		return prizes
	}
	if int(template.IsAward) == titleAward {
		if title := h.gameDataManager.FindUniqueTitleByName(template.Name); title != nil {
			return []appachievement.Reward{{Title: int(title.ID), Count: 1}}
		}
	}
	h.logger.Warn("Achievement promises a reward the data does not name", zap.Int64("achievement_id", template.ID))
	return nil
}

func (h *Handler) roomFor(ctx context.Context, characterID int64, prizes []appachievement.Reward) string {
	slots := 0
	for _, prize := range prizes {
		if prize.Item > 0 {
			slots++
		}
		if prize.Medal == 0 {
			continue
		}
		if h.medals == nil {
			return systemIsBusy
		}
		room, err := h.medals.HasRoom(ctx, characterID, prize.Medal)
		if err != nil {
			h.logger.Error("Medal room not read", zap.Int64("character_id", characterID), zap.Error(err))
			return systemIsBusy
		}
		if !room {
			return noMedalRoom
		}
	}
	if slots == 0 {
		return ""
	}
	if h.itemService == nil {
		return systemIsBusy
	}
	free, err := h.itemService.GetBagRemainingSlots(ctx, characterID)
	if err != nil {
		h.logger.Error("Bag room not read", zap.Int64("character_id", characterID), zap.Error(err))
		return systemIsBusy
	}
	if free < slots {
		return fmt.Sprintf(noBagRoom, slots)
	}
	return ""
}

func (h *Handler) give(ctx *rtmp.RPCContext, characterID int64, prizes []appachievement.Reward) (given int, err error) {
	for _, prize := range prizes {
		switch {
		case prize.Item > 0:
			err = h.giveItem(ctx, characterID, prize.Item, prize.Count)
		case prize.Medal > 0:
			_, _, err = h.medals.AddMedalToBag(ctx.Context, characterID, prize.Medal, prize.Count)
		case prize.Title > 0:
			err = h.giveTitle(ctx, characterID, prize.Title)
		}
		if err != nil {
			return given, err
		}
		given++
	}
	return given, nil
}

func (h *Handler) giveItem(ctx *rtmp.RPCContext, characterID int64, templateID, count int) error {
	added, err := h.itemService.AddItemToSlot(ctx.Context, characterID, templateID, domainitem.ItemTypeQuest, count, false, domainitem.SlotTypeBag)
	if err != nil {
		return err
	}
	if added == nil {
		return pkgerrors.ErrInventoryFull
	}
	name, kind := "", 0
	if template := h.gameDataManager.GetItem(templateID); template != nil {
		name, kind = template.Name, int(template.Kind)
	}
	_ = ctx.Connection.SendCallback("onAddItem", map[string]interface{}{"i": templateID, "q": count, "s": "", "c": added.ColorCode, "t": itemTable, "n": name, "tt": kind})
	return ctx.Connection.SendCallback("onAddCharactorSlot", added.ToDTO())
}

func (h *Handler) giveTitle(ctx *rtmp.RPCContext, characterID int64, titleID int) error {
	if h.titleService == nil {
		return pkgerrors.ErrSystemError
	}
	granted, err := h.titleService.GrantTitle(ctx.Context, characterID, titleID)
	if err != nil || !granted.Added {
		return err
	}
	rtmputils.SendTitleGrantedCallback(ctx.Connection, titleID, granted.Titles, granted.SpecialTitles, granted.IsSpecial)
	rtmputils.SendTitleIcon(ctx, h.titleService, characterID, titleID, h.logger)
	if template := h.gameDataManager.GetTitle(titleID); template != nil {
		_ = ctx.Connection.SendCallback("onAchieveTitle", template.N)
	}
	return nil
}
