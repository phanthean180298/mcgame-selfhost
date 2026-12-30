// Open-sourced by BaoLT

// Nine boss floors panel (activity 13). The teams are the creatures the data names for this event. The
// amounts are a guess: the panel only says that wins give things for raising and dyeing wings.
package activity

import (
	"context"
	"errors"
	"strconv"
	"strings"

	appactivity "mcgame-server/internal/application/activity"
	"mcgame-server/internal/application/nineboss"
	"mcgame-server/internal/application/trials"
	domainchar "mcgame-server/internal/domain/character"
	combatdomain "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	nineBossDaily     = 1
	nineBossPaid      = 1
	nineBossLevelStep = 2
)

var nineBossFloors = [nineboss.Floors]trials.Floor{
	{Boss: []int{1272}, Creatures: []int{1273, 1315}},
	{Boss: []int{1274}, Creatures: []int{1275, 1276, 1277, 1278}},
	{Boss: []int{1269}, Creatures: []int{1292, 1293, 1294, 1295}},
	{Boss: []int{1284}, Creatures: []int{1285, 1286, 1287, 1288}},
	{Boss: []int{1307}, Creatures: []int{1308, 1309, 1310, 1311}},
	{Boss: []int{1300}, Creatures: []int{1301, 1301}},
	{Boss: []int{1306}, Creatures: []int{1301, 1301, 1305}},
	{Boss: []int{1304, 1303}},
	{Boss: []int{1312}, Creatures: []int{1313, 1316, 1317, 1318}},
}

func (h *Handler) SetNineBoss(service *nineboss.Service) {
	h.nineBoss = service
}

func (h *Handler) registerNineBoss(dispatcher *rtmp.RPCDispatcher) {
	for method, play := range map[string]fairPlay{
		"initNineFloorPanel":  h.showNineBoss,
		"attachThisFloorBoss": h.attackNineBoss,
		"getNineBossAward":    h.takeNineBoss,
	} {
		dispatcher.Register(method, h.fairHandler(method, play))
	}
}

func (h *Handler) refuseNineBoss(ctx *rtmp.RPCContext, characterID int64, err error) (interface{}, error) {
	messages := map[error]string{
		nineboss.ErrLevel:   "Cấp độ không đủ, cần cấp 130 mới có thể tham gia",
		nineboss.ErrClosed:  "Hãy khiêu chiến thành công tầng trước",
		nineboss.ErrTaken:   "Hôm nay đã nhận thưởng",
		nineboss.ErrNothing: "Hôm nay chưa khiêu chiến thành công tầng nào",
		errMazeGold:         "Không đủ vàng",
	}
	message := "Thao tác chưa thành công, hãy thử lại"
	for known, text := range messages {
		if errors.Is(err, known) {
			message = text
		}
	}
	h.logger.Warn("nine boss request refused", zap.Int64("character_id", characterID), zap.Error(err))
	return nil, ctx.Connection.SendCallback("onSystemSay", message)
}

func nineBossPayload(state nineboss.State) map[string]interface{} {
	beaten := make([]string, len(state.Beaten))
	for i, floor := range state.Beaten {
		beaten[i] = strconv.Itoa(floor)
	}
	used := 0
	if state.Taken {
		used = nineBossDaily
	}
	return map[string]interface{}{
		"f": state.Top, "df": []interface{}{0, used, strings.Join(beaten, ","), nineBossDaily},
	}
}

func (h *Handler) showNineBoss(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	state, err := h.nineBoss.View(ctx.Context, character.ID)
	if err != nil {
		return nil, err
	}
	return nineBossPayload(state), nil
}

func (h *Handler) attackNineBoss(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	numbers, err := fairNumbers(args, 1)
	if err != nil {
		return nil, err
	}
	if h.combatService == nil || h.gameData == nil {
		return nil, pkgerrors.ErrSystemError
	}
	if ctx.Connection.IsInBattle() {
		return nil, nil
	}
	number := numbers[0]
	if err := h.nineBoss.CanAttack(ctx.Context, character.ID, character.Level, number); err != nil {
		return h.refuseNineBoss(ctx, character.ID, err)
	}
	if character.CurrentHP <= 0 {
		return nil, ctx.Connection.SendCallback("onSystemSay", "Hãy hồi phục HP trước khi chiến đấu")
	}
	floor := nineBossFloors[number-1]
	floor.Level = nineboss.MinLevel + (number-1)*nineBossLevelStep
	connection := ctx.Connection
	battle, err := h.combatService.StartPVEBattleWithMultipleEnemies(context.Background(), character.ID, 0, connection.GetChannelID(), h.trialEnemies(floor), connection.IsPlayerInFront())
	if err != nil {
		return nil, err
	}
	battle.OnEnded = func(winner combatdomain.Side) {
		if winner == combatdomain.SidePlayer {
			h.nineBossBeaten(connection, character.ID, number)
		}
	}
	h.openMenuBattle(ctx, character.ID, battle)
	return nil, nil
}

func (h *Handler) nineBossBeaten(connection *rtmp.Connection, characterID int64, number int) {
	background := context.Background()
	first, err := h.nineBoss.Beaten(background, characterID, number)
	if err != nil {
		h.logger.Error("nine boss win not saved", zap.Int64("character_id", characterID), zap.Int("floor", number), zap.Error(err))
		return
	}
	if first {
		h.giveGameItem(&rtmp.RPCContext{Context: background, Connection: connection}, characterID, nineFirst.Row(0).Int("item"), nineFirst.Row(0).Int("count"))
	}
}

func (h *Handler) takeNineBoss(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	numbers, err := fairNumbers(args, 2)
	if err != nil {
		return nil, err
	}
	paid := numbers[1] == nineBossPaid
	price := 0
	if paid {
		price = nineboss.PaidGold
	}
	var floor int
	var state nineboss.State
	err = h.payGame(ctx, character, price, func() (err error) {
		floor, state, err = h.nineBoss.Take(ctx.Context, character.ID, paid)
		return err
	})
	if err != nil {
		return h.refuseNineBoss(ctx, character.ID, err)
	}
	h.recordDiary(ctx.Context, character.ID, appactivity.DiaryNineBoss)
	if prize := nineDaily.Row(floor - 1); prize.Int("item") > 0 {
		h.giveGameItem(ctx, character.ID, prize.Int("item"), prize.Int("count"))
	}
	return nineBossPayload(state), nil
}
