// Open-sourced by BaoLT

// Trial floors. trialsStart opens the floor's battle at once: the game data has no monster positions for
// the trial maps. The floor's score is the share of HP the character has left (the client draws one, two
// or three stars at 1, 50 and 65). The second weekly reward paid with gold has no known price, so it is refused.
package activity

import (
	"context"
	"errors"
	"strconv"
	"strings"

	appcombat "mcgame-server/internal/application/combat"
	"mcgame-server/internal/application/trials"
	combatdomain "mcgame-server/internal/domain/combat"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

func (h *Handler) SetTrialsService(service *trials.Service) {
	h.trials = service
}

func (h *Handler) registerTrials(dispatcher *rtmp.RPCDispatcher) {
	dispatcher.Register("trialsPanelInit", h.TrialsPanelInit)
	dispatcher.Register("trialsStart", h.TrialsStart)
	dispatcher.Register("trialsFirstKillAwardTake", h.TrialsFirstAward)
	dispatcher.Register("trialsAwardTake", h.TrialsWeeklyAward)
	dispatcher.Register("trialsAwardTakeByGold", h.TrialsAwardByGold)
}

func trialsPayload(state trials.State, floor int) map[string]interface{} {
	passed, score, first := map[string]interface{}{}, map[string]interface{}{}, map[string]interface{}{}
	for number := 1; number <= trials.FloorCount; number++ {
		key := strconv.Itoa(number)
		if state.PassedWeek[number] != "" {
			passed[key] = state.PassedWeek[number]
			score[key] = max(state.Score[number], 2)
		}
		if state.FirstTaken[number] {
			first[key] = 1
		}
	}
	return map[string]interface{}{
		"m": trials.TriesPerDay, "n": state.Used, "nf": floor, "t": state.Day, "ut": state.Day,
		"kt": passed, "sc": score, "a": first, "at": state.WeekTaken,
	}
}

func (h *Handler) TrialsPanelInit(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	_, characterID, err := h.characterID(ctx, "TrialsPanelInit")
	if err != nil {
		return nil, err
	}
	state, err := h.trials.Progress(ctx.Context, characterID)
	if err != nil {
		return nil, err
	}
	return trialsPayload(state, 0), nil
}

func trialsMessage(err error) string {
	switch {
	case errors.Is(err, trials.ErrFloorClosed):
		return "Chưa đủ điều kiện khiêu chiến tầng này"
	case errors.Is(err, trials.ErrLevelTooLow):
		return "Cần cấp 130 mới có thể vào Vùng Đất Rèn Luyện"
	case errors.Is(err, trials.ErrNoTriesLeft):
		return "Đã hết lượt khiêu chiến hôm nay"
	case errors.Is(err, trials.ErrNoReward):
		return "Không có phần thưởng để nhận"
	default:
		return "Thao tác chưa thành công, hãy thử lại"
	}
}

func (h *Handler) refuseTrials(ctx *rtmp.RPCContext, characterID int64, err error) (interface{}, error) {
	h.logger.Warn("trials request refused", zap.Int64("character_id", characterID), zap.Error(err))
	_ = ctx.Connection.SendCallback("onSystemSay", trialsMessage(err))
	return nil, nil
}

func plainMonsterName(name string) string {
	name, _, _ = strings.Cut(name, "【")
	return strings.TrimSpace(name)
}

func (h *Handler) trialEnemies(floor trials.Floor) []appcombat.NPCTemplateData {
	enemies := make([]appcombat.NPCTemplateData, 0, len(floor.Boss)+len(floor.Creatures))
	add := func(ids []int, bossFlag int) {
		for _, id := range ids {
			creature := h.gameData.GetCreature(id)
			if creature == nil {
				continue
			}
			enemy := appcombat.CalculateCreatureStats(creature, floor.Level)
			enemy.ID, enemy.BossFlag = id, bossFlag
			enemy.Name = plainMonsterName(enemy.Name)
			enemies = append(enemies, enemy)
		}
	}
	add(floor.Boss, 1)
	add(floor.Creatures, 0)
	return enemies
}

func (h *Handler) TrialsStart(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	_, characterID, err := h.characterID(ctx, "TrialsStart")
	if err != nil {
		return nil, err
	}
	if len(args) < 1 || ctx.Connection == nil || h.combatService == nil || h.characterRepo == nil || h.gameData == nil {
		return nil, pkgerrors.ErrInvalidInput
	}
	number, ok := parseIntArg(args[0])
	if !ok {
		return nil, pkgerrors.ErrInvalidInput
	}
	if ctx.Connection.IsInBattle() {
		return nil, nil
	}
	character, err := h.characterRepo.FindByID(ctx.Context, characterID)
	if err != nil {
		return nil, err
	}
	floor, state, err := h.trials.Start(ctx.Context, characterID, character.Level, number)
	if err != nil {
		return h.refuseTrials(ctx, characterID, err)
	}
	connection := ctx.Connection
	battle, err := h.combatService.StartPVEBattleWithMultipleEnemies(context.Background(), characterID, 0, connection.GetChannelID(), h.trialEnemies(floor), connection.IsPlayerInFront())
	if err != nil {
		return nil, err
	}
	battle.OnEnded = func(winner combatdomain.Side) {
		if winner == combatdomain.SidePlayer {
			h.trialPassed(connection, battle, characterID, number)
		}
	}
	h.openMenuBattle(ctx, characterID, battle)
	_ = connection.SendCallback("onUpdateTrialsCharData", trialsPayload(state, number))
	return nil, nil
}

func (h *Handler) trialPassed(connection *rtmp.Connection, battle *combatdomain.Battle, characterID int64, number int) {
	score := 0
	if fighter := battle.GetParticipant(strconv.FormatInt(characterID, 10)); fighter != nil && fighter.MaxHP > 0 {
		score = max(fighter.CurrentHP, 0) * 100 / fighter.MaxHP
	}
	state, err := h.trials.Passed(context.Background(), characterID, number, score)
	if err != nil {
		h.logger.Error("trial floor not saved", zap.Int64("character_id", characterID), zap.Int("floor", number), zap.Error(err))
		return
	}
	_ = connection.SendCallback("onUpdateTrialsCharData", trialsPayload(state, number))
}

func (h *Handler) TrialsFirstAward(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	_, characterID, err := h.characterID(ctx, "TrialsFirstAward")
	if err != nil {
		return nil, err
	}
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidInput
	}
	number, ok := parseIntArg(args[0])
	if !ok {
		return nil, pkgerrors.ErrInvalidInput
	}
	return h.payTrials(ctx, characterID, number, func() ([]trials.Reward, trials.State, error) {
		return h.trials.TakeFirst(ctx.Context, characterID, number)
	})
}

func (h *Handler) TrialsWeeklyAward(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	_, characterID, err := h.characterID(ctx, "TrialsWeeklyAward")
	if err != nil {
		return nil, err
	}
	return h.payTrials(ctx, characterID, 0, func() ([]trials.Reward, trials.State, error) {
		return h.trials.TakeWeekly(ctx.Context, characterID)
	})
}

func (h *Handler) TrialsAwardByGold(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if ctx.Connection != nil {
		_ = ctx.Connection.SendCallback("onSystemSay", "Nhận thêm thưởng bằng vàng chưa mở")
	}
	return nil, nil
}

func (h *Handler) payTrials(ctx *rtmp.RPCContext, characterID int64, number int, take func() ([]trials.Reward, trials.State, error)) (interface{}, error) {
	if h.itemService == nil || ctx.Connection == nil {
		return nil, pkgerrors.ErrSystemError
	}
	const mostRewards = 5
	free, err := h.itemService.GetBagRemainingSlots(ctx.Context, characterID)
	if err != nil {
		return nil, err
	}
	if free < mostRewards {
		_ = ctx.Connection.SendCallback("onSystemSay", "Túi đồ cần còn 5 ô trống để nhận thưởng")
		return nil, nil
	}
	rewards, state, err := take()
	if err != nil {
		return h.refuseTrials(ctx, characterID, err)
	}
	for _, reward := range rewards {
		added, err := h.itemService.AddItemWithBind(ctx.Context, characterID, reward.ItemID, domainitem.ItemTypeConsumable, reward.Count, true)
		if err != nil {
			h.logger.Error("trial reward not given", zap.Int64("character_id", characterID), zap.Int("item_id", reward.ItemID), zap.Int("count", reward.Count), zap.Error(err))
			continue
		}
		h.sendPMGrantedItemCallbacks(ctx, characterID, added, "")
	}
	_ = ctx.Connection.SendCallback("onUpdateTrialsCharData", trialsPayload(state, number))
	return nil, nil
}
