// Open-sourced by BaoLT

// Training course panel (activity 80). Pencils go to the character's own balance and are spent in the
// credit shop number 7; the other awards go to the bag as bound items.
package activity

import (
	"context"
	"errors"

	appactivity "mcgame-server/internal/application/activity"
	"mcgame-server/internal/application/training"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	trainingShop       = 7
	trainingPencil     = 6733
	trainingDateFormat = "02/01/2006"
	trainingWeekly     = 2
)

var trainingMessages = map[error]string{
	training.ErrClosed:  "Hãy mở nhiệm vụ hàng ngày trước",
	training.ErrGoal:    "Nhiệm vụ chưa hoàn thành hoặc đã nhận thưởng",
	training.ErrOwned:   "Đã mở khóa học cao cấp",
	training.ErrLocked:  "Hãy mua khóa học cao cấp trước",
	training.ErrTop:     "Khóa học chỉ có 70 cấp",
	training.ErrNothing: "Không có phần thưởng để nhận",
	training.ErrBagFull: "Túi đồ đã đầy",
	errMazeGold:         "Không đủ vàng",
}

func (h *Handler) SetTraining(course *training.Service) {
	h.training = course
}

func (h *Handler) registerTraining(dispatcher *rtmp.RPCDispatcher) {
	for method, play := range map[string]fairPlay{
		"getTXKCData":           h.trainingStep(nil),
		"takeTXKCDailyQuest":    h.trainingStep(h.openTraining),
		"TXKCGetProgressEXP":    h.trainingStep(h.takeTrainingGoal),
		"takeTXKCFreeAward":     h.trainingStep(h.takeTrainingAwards(false)),
		"takeTXKCAdvanAward":    h.trainingStep(h.takeTrainingAwards(true)),
		"openTXKCAdvanceCourse": h.trainingStep(h.upgradeTraining),
		"buyTXKCEXP":            h.trainingStep(h.buyTrainingLevels),
		"openTXKCShop":          h.openTrainingShop,
	} {
		dispatcher.Register(method, h.fairHandler(method, play))
	}
}

func (h *Handler) recordDiary(ctx context.Context, characterID int64, task int) {
	if h.dailyActService != nil {
		h.dailyActService.Record(ctx, characterID, task)
	}
}

func (h *Handler) trainingStep(step func(*rtmp.RPCContext, *domainchar.Character, []interface{}) error) fairPlay {
	return func(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
		if h.training == nil {
			return nil, pkgerrors.ErrSystemError
		}
		if step != nil {
			if err := step(ctx, character, args); err != nil {
				return nil, h.refuseTraining(ctx, character.ID, err)
			}
		}
		return nil, h.sendTraining(ctx, character.ID)
	}
}

func (h *Handler) refuseTraining(ctx *rtmp.RPCContext, characterID int64, err error) error {
	message := "Thao tác chưa thành công, hãy thử lại"
	for known, text := range trainingMessages {
		if errors.Is(err, known) {
			message = text
		}
	}
	h.logger.Warn("training course request refused", zap.Int64("character_id", characterID), zap.Error(err))
	return ctx.Connection.SendCallback("onSystemSay", message)
}

func (h *Handler) sendTraining(ctx *rtmp.RPCContext, characterID int64) error {
	view, err := h.training.View(ctx.Context, characterID)
	if err != nil {
		return err
	}
	exp := view.State.Exp % training.LevelExp
	if view.State.Level() == training.Levels {
		exp = 0
	}
	paid := 0
	if view.State.Advanced {
		paid = 1
	}
	flag := map[string]interface{}{
		"lev": view.State.Level(), "exp": exp, "p": paid, "awd1": view.State.Free, "awd2": view.State.Paid,
		"spIndex": view.Special, "dd": false, "wd": goalPayload(view.Weekly),
	}
	if view.State.Opened {
		flag["dd"] = goalPayload(view.Daily)
	}
	return ctx.Connection.SendCallback("onTXKCGetData", map[string]interface{}{
		"start": view.Start.Format(trainingDateFormat), "end": view.End.Format(trainingDateFormat), "days": view.Days, "flag": flag,
	})
}

func goalPayload(goals map[string]string) map[string]interface{} {
	payload := make(map[string]interface{}, len(goals))
	for goal, text := range goals {
		payload[goal] = text
	}
	return payload
}

func (h *Handler) openTraining(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) error {
	return h.training.Open(ctx.Context, character.ID)
}

func (h *Handler) takeTrainingGoal(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) error {
	numbers, err := fairNumbers(args, 2)
	if err != nil {
		return err
	}
	if numbers[0] == trainingWeekly {
		return h.training.TakeWeekly(ctx.Context, character.ID, numbers[1])
	}
	return h.training.TakeDaily(ctx.Context, character.ID, numbers[1])
}

func (h *Handler) upgradeTraining(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) error {
	return h.payGame(ctx, character, training.AdvancedGold, func() error {
		return h.training.Upgrade(ctx.Context, character.ID)
	})
}

func (h *Handler) buyTrainingLevels(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) error {
	numbers, err := fairNumbers(args, 1)
	if err != nil {
		return err
	}
	levels := numbers[0]
	if levels < 1 || levels > training.Levels {
		return training.ErrTop
	}
	return h.payGame(ctx, character, levels*training.LevelGold, func() error {
		return h.training.BuyLevels(ctx.Context, character.ID, levels)
	})
}

func (h *Handler) takeTrainingAwards(paid bool) func(*rtmp.RPCContext, *domainchar.Character, []interface{}) error {
	return func(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) error {
		room, err := h.itemService.GetBagRemainingSlots(ctx.Context, character.ID)
		if err != nil {
			return err
		}
		awards, err := h.training.TakeAwards(ctx.Context, character.ID, paid, room)
		if err != nil {
			return err
		}
		for _, award := range awards {
			if award.Item != trainingPencil {
				h.giveGameItem(ctx, character.ID, award.Item, award.Count)
				continue
			}
			if err := h.giveGamePoints(ctx, character, domainchar.CurrencyShowTime2, award.Count); err != nil {
				h.logger.Error("training pencils not given", zap.Int64("character_id", character.ID), zap.Int("count", award.Count), zap.Error(err))
			}
		}
		return nil
	}
}

func (h *Handler) openTrainingShop(ctx *rtmp.RPCContext, _ *domainchar.Character, _ []interface{}) (interface{}, error) {
	return nil, ctx.Connection.SendCallback("openShopById", trainingShop)
}

func (h *Handler) recordBossBook(ctx context.Context, characterID int64) {
	h.recordDiary(ctx, characterID, appactivity.DiaryBossBook)
}
