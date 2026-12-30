// Open-sourced by BaoLT

// Requests and pushes of "Quảng Trường Kỳ Thạch" (activity 41, hall 77, map 76). The rank answer replaces
// the whole row in the client, so it leaves the row out while the client still plays a roll.
package activity

import (
	"context"
	"errors"
	"strconv"
	"time"

	"mcgame-server/internal/application/gemplaza"
	"mcgame-server/internal/application/teamevent"
	"mcgame-server/internal/application/trials"
	domainchar "mcgame-server/internal/domain/character"
	combatdomain "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/domain/eventplan"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const plazaRollShown = 90 * time.Second

var (
	plazaCreatures = map[int]int{
		gemplaza.Red: 1810, gemplaza.Yellow: 1811, gemplaza.Blue: 1812, gemplaza.Green: 1813, gemplaza.Mine: 1808,
	}
	plazaMessages = map[error]string{
		gemplaza.ErrHall:      "Đại sảnh mở lúc {open} {days}",
		gemplaza.ErrClosed:    "Khu vực thi đấu mở từ {+20} đến {close}",
		gemplaza.ErrLevel:     "Cần đạt Lv50 trở lên",
		gemplaza.ErrTeam:      "Cần nhóm ít nhất 2 người",
		gemplaza.ErrFull:      "Nhóm này đã đủ người tham gia",
		gemplaza.ErrOtherTeam: "Trong nhóm có người đã tham gia cùng nhóm khác",
		gemplaza.ErrNotIn:     "Bạn chưa tham gia sự kiện",
		gemplaza.ErrNotYet:    "Chỉ có thể thao tác từ {+30} đến {close}",
		gemplaza.ErrOver:      "Nhóm của bạn đã kết thúc sự kiện",
		gemplaza.ErrGone:      "Quả bóng này không còn nữa",
		gemplaza.ErrBusy:      "Quả bóng này đang trong trận đấu",
		gemplaza.ErrNoChanges: "Mỗi giai đoạn thao tác chỉ được đổi màu 3 lần",
		teamevent.ErrNoAward:  "Không có phần thưởng để nhận",
		pkgerrors.ErrInBattle: "Không thể thao tác khi đang chiến đấu",
	}
)

func (h *Handler) StartGemPlaza(ctx context.Context, event *gemplaza.Event, awards *teamevent.Awards) {
	h.plaza, h.plazaAwards = event, awards
	go event.Run(ctx, plazaStage{h})
}

func (h *Handler) registerGemPlaza(dispatcher *rtmp.RPCDispatcher) {
	for method, play := range map[string]fairPlay{
		"hulaEntraHole":   h.enterPlazaHall,
		"hulaGetRankData": h.rankPlaza,
		"hulaAskBattle":   h.fightPlaza,
		"hulaNpcAward":    h.openPlazaChest,
		"hulaChangeColor": h.changePlaza,
	} {
		dispatcher.Register(method, h.fairHandler(method, func(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
			if h.plaza == nil {
				return nil, pkgerrors.ErrSystemError
			}
			reply, err := play(ctx, character, args)
			if err != nil {
				return nil, h.refusePlaza(ctx, character.ID, err)
			}
			return reply, nil
		}))
	}
}

func (h *Handler) refusePlaza(ctx *rtmp.RPCContext, characterID int64, err error) error {
	message := "Thao tác chưa thành công, hãy thử lại"
	for known, text := range plazaMessages {
		if errors.Is(err, known) {
			message = eventplan.Fill(eventplan.GemPlaza, text)
		}
	}
	h.logger.Warn("stone event request refused", zap.String("method", ctx.Method), zap.Int64("character_id", characterID), zap.Error(err))
	return ctx.Connection.SendCallback("onSystemSay", message)
}

func (h *Handler) enterPlazaHall(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	if ctx.Connection.IsInBattle() {
		return nil, pkgerrors.ErrInBattle
	}
	if !h.plaza.HallOpen() {
		return nil, gemplaza.ErrHall
	}
	followers := h.followersOf(ctx, character.ID)
	if err := h.goToEvent(ctx, character.ID, gemplaza.HallID); err != nil {
		return nil, err
	}
	h.bring(ctx, followers, func(caller *rtmp.RPCContext, member *domainchar.Character) error {
		return h.goToEvent(caller, member.ID, gemplaza.HallID)
	}, h.refusePlazaTo)
	return nil, nil
}

func (h *Handler) enterPlaza(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	if ctx.Connection.IsInBattle() {
		return nil, pkgerrors.ErrInBattle
	}
	leader, team, err := h.eventTeam(ctx.Context, character)
	if err != nil {
		return nil, err
	}
	if err := h.plaza.Enter(gemplaza.Player{ID: character.ID, Name: character.Name}, character.Level, leader, team); err != nil {
		return nil, err
	}
	followers := h.followersOf(ctx, character.ID)
	if err := h.goToEvent(ctx, character.ID, gemplaza.MapID); err != nil {
		return nil, err
	}
	h.bring(ctx, followers, func(caller *rtmp.RPCContext, member *domainchar.Character) error {
		if err := h.plaza.Enter(gemplaza.Player{ID: member.ID, Name: member.Name}, member.Level, leader, team); err != nil {
			return err
		}
		return h.goToEvent(caller, member.ID, gemplaza.MapID)
	}, h.refusePlazaTo)
	return nil, nil
}

func (h *Handler) refusePlazaTo(caller *rtmp.RPCContext, err error) {
	_ = h.refusePlaza(caller, caller.Connection.GetCharacterID(), err)
}

func (h *Handler) showGemPlaza(connection *rtmp.Connection, characterID int64, mapID int) {
	if h.plaza == nil || connection == nil || mapID != gemplaza.MapID {
		return
	}
	if view, ok := h.plaza.View(characterID); ok {
		_ = connection.SendCallback("onGetHulaData", map[string]interface{}{"tData": view, "rank": plazaRows(h.plaza.Rank())})
	}
}

func plazaRows(standings []gemplaza.Standing) []interface{} {
	rows := make([]interface{}, len(standings))
	for i, standing := range standings {
		members := standing.Members
		if !containsPlayer(members, standing.Leader.ID) {
			members = append(members, standing.Leader)
		}
		rows[i] = map[string]interface{}{
			"score": standing.Score, "leaderId": standing.Leader.ID, "members": gemplaza.PlayersData(members),
		}
	}
	return rows
}

func containsPlayer(players []gemplaza.Player, id int64) bool {
	for _, player := range players {
		if player.ID == id {
			return true
		}
	}
	return false
}

func (h *Handler) rankPlaza(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	reply := map[string]interface{}{"rank": plazaRows(h.plaza.Rank()), "info": nil}
	mapID, _ := ctx.Connection.GetSceneInfo()
	if mapID != gemplaza.MapID || time.Since(time.Unix(h.plazaRolled.Load(), 0)) < plazaRollShown {
		return reply, nil
	}
	if view, ok := h.plaza.View(character.ID); ok {
		reply["info"] = view
	}
	return reply, nil
}

func (h *Handler) onPlazaMap(ctx *rtmp.RPCContext, args []interface{}, count int) ([]int, error) {
	if ctx.Connection.IsInBattle() {
		return nil, pkgerrors.ErrInBattle
	}
	if mapID, _ := ctx.Connection.GetSceneInfo(); mapID != gemplaza.MapID {
		return nil, gemplaza.ErrNotIn
	}
	return fairNumbers(args, count)
}

func (h *Handler) fightPlaza(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	numbers, err := h.onPlazaMap(ctx, args, 1)
	if err != nil {
		return nil, err
	}
	if character.CurrentHP <= 0 {
		return nil, ctx.Connection.SendCallback("onSystemSay", "Hãy hồi phục HP trước khi chiến đấu")
	}
	id := numbers[0]
	kind, err := h.plaza.Challenge(character.ID, id)
	if err != nil {
		return nil, err
	}
	enemies := h.trialEnemies(trials.Floor{Level: character.Level, Creatures: []int{plazaCreatures[kind]}})
	battle, err := h.combatService.StartPVEBattleWithMultipleEnemies(context.Background(), character.ID, 0, ctx.Connection.GetChannelID(), enemies, ctx.Connection.IsPlayerInFront())
	if err != nil {
		h.plaza.Fought(character.ID, id, false)
		return nil, err
	}
	battle.OnEnded = func(winner combatdomain.Side) {
		if members, beaten := h.plaza.Fought(character.ID, id, winner == combatdomain.SidePlayer); beaten {
			h.tally.Count(character.ID, "plaza_push", 0, 1)
			if kind == gemplaza.Mine {
				h.tally.Count(character.ID, "plaza_mine", 0, 1)
			}
			h.tellPlaza(members, "onHulaBattleEnd", map[string]interface{}{"isWin": true, "obj": map[string]interface{}{"index": id}})
		}
	}
	h.openMenuBattle(ctx, character.ID, battle)
	return nil, nil
}

func (h *Handler) changePlaza(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	numbers, err := h.onPlazaMap(ctx, args, 2)
	if err != nil {
		return nil, err
	}
	members, kind, err := h.plaza.ChangeColor(character.ID, numbers[0], numbers[1])
	if err != nil {
		return nil, err
	}
	h.tellPlaza(members, "onHulaChange", map[string]interface{}{"index": numbers[0], "targetNPCId": kind})
	return nil, nil
}

func (h *Handler) tellPlaza(members []int64, method string, payload interface{}) {
	h.tellOnMap(members, gemplaza.MapID, method, payload)
}

func (h *Handler) openPlazaChest(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	numbers, err := h.onPlazaMap(ctx, args, 1)
	if err != nil {
		return nil, err
	}
	members, err := h.plaza.Open(character.ID, numbers[0])
	if err != nil {
		return nil, err
	}
	h.tellPlaza(members, "onHulaNPCAward", map[string]interface{}{"index": numbers[0]})
	for _, id := range members {
		connection := h.rtmpServer.GetConnectionByCharacterID(strconv.FormatInt(id, 10))
		if connection == nil {
			continue
		}
		h.giveGameItem(&rtmp.RPCContext{Context: ctx.Context, Connection: connection}, id, gemplaza.ChestBag, 1)
	}
	return nil, nil
}
