// TaskSweepPanel calls for the automatic run of a star palace (tasks 101 to 112). The panel opens from the star map
// with initTaskSweepPanelByClient(0, difficulty, palace, 3); the same call with type 1 is for dungeons, which stay
// closed. The panel shares its other calls with the loop quests, so auto_loop.go passes the palace tasks on to here.
// The client's autoTaskSweepSure and autoTaskSweepCancel are never called: that code is dead in the client.
package quest

import (
	"fmt"

	appactivity "mcgame-server/internal/application/activity"
	appstarinstance "mcgame-server/internal/application/starinstance"
	"mcgame-server/internal/infrastructure/rtmp"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"

	"go.uber.org/zap"
)

const (
	palacePanelKind = 3
	palaceArgs      = 4
	palaceBagSlots  = 1
	palaceTaskGold  = 2
	petExpShare     = 2
)

var palaceNames = [...]string{"", "Bạch Dương", "Kim Ngưu", "Song Tử", "Cự Giải", "Sư Tử", "Xử Nữ", "Thiên Bình", "Hổ Cáp", "Nhân Mã", "Ma Kết", "Bảo Bình", "Song Ngư"}

func (h *Handler) SetPalaceRuns(runs *appstarinstance.Service) { h.palaceRuns = runs }

func palaceTaskName(taskID int) string {
	sid, _ := appstarinstance.PalaceOfTask(taskID)
	return "Cung " + palaceNames[sid]
}

func (h *Handler) OpenPalaceRun(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	if h.palaceRuns == nil || len(args) < palaceArgs {
		return nil, nil
	}
	level, levelErr := parseIntArg(args[1])
	sid, sidErr := parseIntArg(args[2])
	kind, kindErr := parseIntArg(args[3])
	if levelErr != nil || sidErr != nil || kindErr != nil || kind != palacePanelKind {
		return nil, nil
	}
	view, err := h.palaceRuns.OpenAutoRun(ctx.Context, characterID, sid, level)
	if err != nil {
		return h.refuseSweep(ctx, characterID, appstarinstance.TaskOfPalace(sid), err)
	}
	return nil, ctx.Connection.SendCallback("initTaskSweepPanel", palacePanel(view))
}

func palacePanel(view *appstarinstance.AutoRunView) map[string]interface{} {
	panel := map[string]interface{}{
		"id": view.Task, "taskId": view.Task, "taskIndex": 1, "taskName": palaceTaskName(view.Task),
		"battleCount": view.Fights, "time": view.FightTime.Milliseconds(), "money": 0, "gold": palaceTaskGold,
		"needBagNum": palaceBagSlots, "smax": view.DailyMax, "snum": view.DailyUsed, "exp": float64(view.Exp), "st": 0,
	}
	if view.Running {
		whole := int64(view.Fights) * view.FightTime.Milliseconds()
		panel["st"] = max(1, min(view.Elapsed.Milliseconds(), whole-leastLeftMs))
	}
	return panel
}

func (h *Handler) palaceCall(ctx *rtmp.RPCContext, characterID int64, taskID int, args []interface{}) (interface{}, error) {
	switch ctx.Method {
	case "taskSweepSure":
		return h.startPalaceRun(ctx, characterID, taskID, args)
	case "taskSweepEnd":
		return h.stopPalaceRun(ctx, characterID, true)
	case "taskSweepCancel":
		return h.stopPalaceRun(ctx, characterID, false)
	case "taskFinishByGold":
		sid, _ := appstarinstance.PalaceOfTask(taskID)
		result, err := h.palaceRuns.FinishAutoRunByGold(ctx.Context, characterID, sid, fightsArg(args))
		if err != nil {
			return nil, err
		}
		_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"gold": result.Char.Gold})
		return nil, h.sendPalaceRunEnd(ctx, result, autoLoopByGoldType)
	}
	return nil, nil
}

func fightsArg(args []interface{}) int {
	if len(args) < 3 {
		return 0
	}
	fights, err := parseIntArg(args[2])
	if err != nil {
		return 0
	}
	return fights
}

func (h *Handler) startPalaceRun(ctx *rtmp.RPCContext, characterID int64, taskID int, args []interface{}) (interface{}, error) {
	sid, _ := appstarinstance.PalaceOfTask(taskID)
	state, err := h.palaceRuns.StartAutoRun(ctx.Context, characterID, sid, fightsArg(args))
	if err != nil {
		return nil, err
	}
	sendPalaceAttempts(ctx, state.DailyMax, state.DailyUsed)
	return map[string]interface{}{"id": taskID, "taskId": taskID, "taskName": palaceTaskName(taskID)}, nil
}

func (h *Handler) stopPalaceRun(ctx *rtmp.RPCContext, characterID int64, whenOver bool) (interface{}, error) {
	result, err := h.palaceRuns.StopAutoRun(ctx.Context, characterID, whenOver)
	if err != nil {
		return nil, err
	}
	if result.Left > 0 {
		return nil, ctx.Connection.SendCallback("onEndBattle", map[string]interface{}{"flag": false, "leftTime": int(result.Left.Seconds()) + 1})
	}
	if whenOver {
		return nil, h.sendPalaceRunEnd(ctx, result, autoLoopEndedType)
	}
	h.sendPalacePay(ctx, characterID, result)
	return nil, ctx.Connection.SendCallback("onTaskSweepCancel", palaceReport(result))
}

func (h *Handler) sendPalaceRunEnd(ctx *rtmp.RPCContext, result *appstarinstance.AutoRunResult, kind int) error {
	h.sendPalacePay(ctx, result.Char.ID, result)
	report := palaceReport(result)
	report["flag"], report["type"] = true, kind
	return ctx.Connection.SendCallback("onEndBattle", report)
}

func palaceReport(result *appstarinstance.AutoRunResult) map[string]interface{} {
	plans := make([]interface{}, 0, len(result.PlanIDs))
	for _, id := range result.PlanIDs {
		plans = append(plans, float64(id))
	}
	return map[string]interface{}{
		"id": result.Task, "taskId": result.Task, "expAdd": float64(result.Exp), "moneyAdd": float64(result.Money), "eItem": plans,
	}
}

func (h *Handler) sendPalacePay(ctx *rtmp.RPCContext, characterID int64, result *appstarinstance.AutoRunResult) {
	if result.DailyMax > 0 {
		sendPalaceAttempts(ctx, result.DailyMax, result.DailyUsed)
	}
	if result.Fights == 0 {
		return
	}
	for range result.Fights {
		ctx.RecordDaily(appactivity.DiaryStarPalace)
	}
	_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"starPnt": result.Char.StarPnt, "moneyBind": result.Char.MoneyBind})
	h.sendGainedExp(ctx, result.Char, result.Exp, result.OldLevel, result.LevelUp)
	h.payPalacePet(ctx, characterID, result.Exp/petExpShare)
	for _, prize := range result.Prizes {
		if prize.Item == nil {
			continue
		}
		payload := prize.Item.ToDTO()
		if h.itemService != nil {
			payload = h.itemService.BuildClientItemDTO(prize.Item)
		}
		_ = ctx.Connection.SendCallback("onAddCharactorSlot", payload)
	}
	rtmputils.SendPalacePrizeNotes(ctx.Connection, result.Prizes)
	_ = ctx.Connection.SendCallback("onSystemSay", fmt.Sprintf("Tự động %s: hoàn thành %d trận", palaceTaskName(result.Task), result.Fights))
}

func (h *Handler) payPalacePet(ctx *rtmp.RPCContext, characterID, exp int64) {
	if h.petService == nil || exp <= 0 {
		return
	}
	active, err := h.petService.GetActivePet(ctx.Context, characterID)
	if err != nil || active == nil {
		return
	}
	grown, levelUp, err := h.petService.GainExperience(ctx.Context, characterID, active.ID, exp)
	if err != nil {
		h.logger.Warn("palace run pet not paid", zap.Int64("character_id", characterID), zap.Int64("pet_id", active.ID), zap.Error(err))
		return
	}
	sendQuestPetRewardCallbacks(ctx.Connection, grown, levelUp)
}

func sendPalaceAttempts(ctx *rtmp.RPCContext, most, used int) {
	_ = ctx.Connection.SendCallback("updateWarMapStatus", map[string]interface{}{"smax": most, "snum": used})
}
