// Open-sourced by BaoLT

// Requests of "Chiến Trường Tula" (activity 44, map 78). A tower or base is fought together with two
// soldiers of its side, the squad that the client's guide sends to help.
package activity

import (
	"context"
	"errors"

	"mcgame-server/internal/application/teamevent"
	"mcgame-server/internal/application/trials"
	"mcgame-server/internal/application/tula"
	domainchar "mcgame-server/internal/domain/character"
	combatdomain "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/domain/eventplan"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

var (
	tulaCreatures = map[int]int{
		2145: 1852, 2146: 1853, 2147: 1854, 2148: 1855, 2149: 1856, 2150: 1857, 2151: 1858, 2152: 1859,
		2155: 1862, 2156: 1863, 2157: 1864, 2158: 1865, 2159: 1866, 2160: 1867, 2161: 1868, 2162: 1869,
	}
	tulaHelpers  = [3]int{0, 1853, 1856}
	tulaMessages = map[error]string{
		tula.ErrClosed:        "Chiến trường mở lúc {open} đến {close} {days}",
		tula.ErrLevel:         "Cần đạt Lv80 trở lên",
		tula.ErrFull:          "Chiến trường đã đủ người",
		tula.ErrNotIn:         "Bạn chưa tham gia sự kiện",
		tula.ErrNotYet:        "Trận chiến diễn ra từ {+30} đến {close}",
		tula.ErrGone:          "Mục tiêu này không còn nữa",
		tula.ErrOwn:           "Không thể tấn công phe mình",
		tula.ErrBusy:          "Mục tiêu này đang trong trận đấu",
		tula.ErrFar:           "Mục tiêu quá xa, không thể tấn công",
		teamevent.ErrNoAward:  "Không có phần thưởng để nhận",
		pkgerrors.ErrInBattle: "Không thể thao tác khi đang chiến đấu",
	}
)

func (h *Handler) StartTula(ctx context.Context, event *tula.Event, awards *tula.Awards) {
	h.tula, h.tulaAwards = event, awards
	go event.Run(ctx, tulaStage{h})
}

func (h *Handler) registerTula(dispatcher *rtmp.RPCDispatcher) {
	for method, play := range map[string]fairPlay{
		"dotaGetPanelData": h.showTulaPanel,
		"dotaGotoMap":      h.enterTula,
		"dotaPlayerVSNPC":  h.fightTula,
		"dotaGetWinAward":  h.tulaAward(func(awards *tula.Awards) *teamevent.Awards { return awards.Win }),
		"dotaGetLossAward": h.tulaAward(func(awards *tula.Awards) *teamevent.Awards { return awards.Loss }),
		"dotaGetRankAward": h.tulaAward(func(awards *tula.Awards) *teamevent.Awards { return awards.Rank }),
	} {
		dispatcher.Register(method, h.fairHandler(method, func(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
			if h.tula == nil {
				return nil, pkgerrors.ErrSystemError
			}
			reply, err := play(ctx, character, args)
			if err != nil {
				return nil, h.refuseTula(ctx, character.ID, err)
			}
			return reply, nil
		}))
	}
}

func (h *Handler) refuseTula(ctx *rtmp.RPCContext, characterID int64, err error) error {
	message := "Thao tác chưa thành công, hãy thử lại"
	for known, text := range tulaMessages {
		if errors.Is(err, known) {
			message = eventplan.Fill(eventplan.Tula, text)
		}
	}
	h.logger.Warn("battlefield request refused", zap.String("method", ctx.Method), zap.Int64("character_id", characterID), zap.Error(err))
	return ctx.Connection.SendCallback("onSystemSay", message)
}

func (h *Handler) showTulaPanel(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	return nil, ctx.Connection.SendCallback("onDataGetPanelData", h.tula.Panel(character.ID))
}

func (h *Handler) tulaAward(pick func(*tula.Awards) *teamevent.Awards) fairPlay {
	return func(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
		return nil, h.takeTeamAward(ctx, character.ID, pick(h.tulaAwards))
	}
}

func (h *Handler) enterTula(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	if ctx.Connection.IsInBattle() {
		return nil, pkgerrors.ErrInBattle
	}
	if err := h.tula.Enter(teamevent.Player{ID: character.ID, Name: character.Name}, character.Level); err != nil {
		return nil, err
	}
	return nil, h.goToTulaSide(ctx, character.ID, h.tula.Side(character.ID))
}

func (h *Handler) showTula(connection *rtmp.Connection, characterID int64, mapID int) {
	if h.tula == nil || connection == nil || mapID != tula.MapID {
		return
	}
	if view, ok := h.tula.View(characterID); ok {
		_ = connection.SendCallback("onGetDotaData", view)
	}
}

func (h *Handler) fightTula(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	numbers, err := fairNumbers(args, 1)
	if err != nil {
		return nil, err
	}
	if ctx.Connection.IsInBattle() {
		return nil, pkgerrors.ErrInBattle
	}
	if mapID, _ := ctx.Connection.GetSceneInfo(); mapID != tula.MapID {
		return nil, tula.ErrNotIn
	}
	if character.CurrentHP <= 0 {
		return nil, ctx.Connection.SendCallback("onSystemSay", "Hãy hồi phục HP trước khi chiến đấu")
	}
	id := numbers[0]
	unit, data, err := h.tula.Challenge(character.ID, id, character.PosX, character.PosY)
	if err != nil {
		return nil, err
	}
	floor := trials.Floor{Level: character.Level, Creatures: []int{tulaCreatures[unit.Kind]}}
	if unit.Role != tula.Soldier {
		helper := tulaHelpers[unit.Side]
		floor = trials.Floor{Level: character.Level, Boss: floor.Creatures, Creatures: []int{helper, helper}}
	}
	battle, err := h.combatService.StartPVEBattleWithMultipleEnemies(context.Background(), character.ID, 0, ctx.Connection.GetChannelID(), h.trialEnemies(floor), ctx.Connection.IsPlayerInFront())
	if err != nil {
		h.tula.Fought(character.ID, id, false)
		return nil, err
	}
	if unit.Role == tula.Soldier {
		h.tellTula("onDotaNpcBattleWithPlayerStart", map[string]interface{}{"npcData": data})
	}
	battle.OnEnded = func(winner combatdomain.Side) {
		h.tulaFought(character.ID, id, winner == combatdomain.SidePlayer)
	}
	h.openMenuBattle(ctx, character.ID, battle)
	return nil, nil
}

func (h *Handler) tulaFought(characterID int64, id int, won bool) {
	role, data := h.tula.Fought(characterID, id, won)
	switch {
	case data == nil:
		return
	case role == tula.Soldier:
		h.tellTula("onDotaNpcBattleWithPlayerEnd", map[string]interface{}{"npcData": data})
	case !won:
		return
	case role == tula.Tower:
		h.tellTula("onDotaTowerBattleWithPlayerEnd", map[string]interface{}{"towerData": data})
	default:
		h.tellTula("onDotaCenterBattleWithPlayerEnd", data)
	}
}
