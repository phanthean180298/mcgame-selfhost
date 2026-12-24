// Open-sourced by BaoLT

// Requests and pushes of "Tiêu trừ khoái lạc" (activity 55, map 87).
package activity

import (
	"context"
	"errors"
	"strconv"

	"mcgame-server/internal/application/tripletown"
	domainchar "mcgame-server/internal/domain/character"
	combatdomain "mcgame-server/internal/domain/combat"
	domaingroup "mcgame-server/internal/domain/group"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	tripleCreatures = 2065
	tripleNearby    = 2
)

var tripleMessages = map[error]string{
	tripletown.ErrClosed:    "Sự kiện mở lúc 12:30 đến 14:00 thứ 7 hàng tuần",
	tripletown.ErrTeam:      "Cần nhóm từ 2 người trở lên mới có thể vào",
	tripletown.ErrFull:      "Nhóm này đã đủ người tham gia",
	tripletown.ErrOtherTeam: "Trong nhóm có người đã tham gia cùng nhóm khác",
	tripletown.ErrNotIn:     "Bạn chưa tham gia sự kiện",
	tripletown.ErrNotYet:    "Chỉ có thể thao tác từ 13:00 đến 14:00",
	tripletown.ErrGone:      "Quái này không còn trên bản đồ",
	tripletown.ErrBusy:      "Quái này đang trong trận đấu",
	tripletown.ErrNotNear:   "Chỉ có thể đổi với quái liền kề",
	tripletown.ErrNoSwaps:   "Mỗi người chỉ có 3 cơ hội đổi vị trí",
	tripletown.ErrNoTurns:   "Nhóm đã dùng hết 10 lần thao tác",
	tripletown.ErrTurn:      "Không thể giảm thêm",
	tripletown.ErrNoAward:   "Không có phần thưởng để nhận",
}

type tripleTeams interface {
	GetGroupByMember(ctx context.Context, charID int64) (*domaingroup.Group, error)
}

func (h *Handler) StartTripleTown(ctx context.Context, event *tripletown.Event, awards *tripletown.Awards, teams tripleTeams) {
	h.triple, h.tripleAwards, h.tripleTeams = event, awards, teams
	go event.Run(ctx, tripleStage{h})
}

func (h *Handler) registerTripleTown(dispatcher *rtmp.RPCDispatcher) {
	for method, play := range map[string]fairPlay{
		"tripleTownEnter":        h.enterTriple,
		"tripleSyncRankList":     h.rankTriple,
		"tripleTownChangeTurn":   h.turnTriple,
		"tripleTownSyncTrunInfo": h.showTripleTurn,
		"tripleTownNpcSwap":      h.swapTriple,
		"tripleTownNpcBattle":    h.fightTriple,
		"tripleTownTakeAward":    h.takeTriple,
	} {
		dispatcher.Register(method, h.fairHandler(method, func(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
			if h.triple == nil {
				return nil, pkgerrors.ErrSystemError
			}
			reply, err := play(ctx, character, args)
			if err != nil {
				return nil, h.refuseTriple(ctx, character.ID, err)
			}
			return reply, nil
		}))
	}
}

func (h *Handler) refuseTriple(ctx *rtmp.RPCContext, characterID int64, err error) error {
	message := "Thao tác chưa thành công, hãy thử lại"
	for known, text := range tripleMessages {
		if errors.Is(err, known) {
			message = text
		}
	}
	h.logger.Warn("elimination event request refused", zap.String("method", ctx.Method), zap.Int64("character_id", characterID), zap.Error(err))
	return ctx.Connection.SendCallback("onSystemSay", message)
}

func (h *Handler) enterTriple(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	if ctx.Connection.IsInBattle() {
		return nil, pkgerrors.ErrInBattle
	}
	leader, team := tripletown.Player{ID: character.ID, Name: character.Name}, []int64{}
	group, err := h.tripleTeams.GetGroupByMember(ctx.Context, character.ID)
	if err != nil && !errors.Is(err, pkgerrors.ErrNotFound) {
		return nil, err
	}
	if group != nil {
		for _, member := range group.Members {
			team = append(team, member.CharID)
			if member.CharID == group.LeaderID {
				leader = tripletown.Player{ID: member.CharID, Name: member.Name}
			}
		}
	}
	if err := h.triple.Enter(tripletown.Player{ID: character.ID, Name: character.Name}, leader, team); err != nil {
		return nil, err
	}
	x, y := h.mazeTravel.SafePoint(tripletown.MapID)
	return nil, h.mazeTravel.MoveCharacter(ctx, character.ID, tripletown.MapID, x, y)
}

func (h *Handler) showTripleTown(connection *rtmp.Connection, characterID int64, mapID int) {
	if h.triple == nil || connection == nil || mapID != tripletown.MapID {
		return
	}
	if view, ok := h.triple.View(characterID); ok {
		_ = connection.SendCallback("tripleTwonSync", view)
	}
}

func (h *Handler) rankTriple(_ *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	reply := map[string]interface{}{"rankList": tripleRows(h.triple.Rank())}
	if leader, ok := h.triple.LeaderOf(character.ID); ok {
		reply["leaderId"] = strconv.FormatInt(leader, 10)
	}
	return reply, nil
}

func (h *Handler) turnTriple(_ *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	numbers, err := fairNumbers(args, 1)
	if err != nil {
		return nil, err
	}
	change, err := h.triple.ChangeTurn(character.ID, numbers[0])
	if err != nil {
		return nil, err
	}
	h.tellTriple(change.Members, "tripleTwonTurnInfo", change.Turn)
	return nil, nil
}

func (h *Handler) showTripleTurn(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	turn, ok := h.triple.Turn(character.ID)
	if !ok {
		return nil, tripletown.ErrNotIn
	}
	return nil, ctx.Connection.SendCallback("tripleTwonTurnInfo", turn)
}

func (h *Handler) onTripleMap(ctx *rtmp.RPCContext) error {
	if ctx.Connection.IsInBattle() {
		return pkgerrors.ErrInBattle
	}
	if mapID, _ := ctx.Connection.GetSceneInfo(); mapID != tripletown.MapID {
		return tripletown.ErrNotIn
	}
	return nil
}

func (h *Handler) swapTriple(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	numbers, err := fairNumbers(args, tripleNearby)
	if err != nil {
		return nil, err
	}
	if err := h.onTripleMap(ctx); err != nil {
		return nil, err
	}
	change, err := h.triple.Swap(character.ID, numbers[0], numbers[1])
	if err != nil {
		return nil, err
	}
	h.tellTriple(change.Members, "onSwapTripleNpc", map[string]interface{}{"tripleNpc": change.First, "swapNpc": change.Second})
	return nil, nil
}

func (h *Handler) fightTriple(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	numbers, err := fairNumbers(args, 1)
	if err != nil {
		return nil, err
	}
	if err := h.onTripleMap(ctx); err != nil {
		return nil, err
	}
	if character.CurrentHP <= 0 {
		return nil, ctx.Connection.SendCallback("onSystemSay", "Hãy hồi phục HP trước khi chiến đấu")
	}
	id := numbers[0]
	kind, err := h.triple.Challenge(character.ID, id)
	if err != nil {
		return nil, err
	}
	enemies := h.trialEnemies(tripleFloor(kind, character.Level))
	battle, err := h.combatService.StartPVEBattleWithMultipleEnemies(context.Background(), character.ID, 0, ctx.Connection.GetChannelID(), enemies, ctx.Connection.IsPlayerInFront())
	if err != nil {
		h.triple.Fought(character.ID, id, false)
		return nil, err
	}
	battle.OnEnded = func(winner combatdomain.Side) {
		change, removed := h.triple.Fought(character.ID, id, winner == combatdomain.SidePlayer)
		if removed {
			h.tellTriple(change.Members, "tripleTownBattleEnd", map[string]interface{}{"instId": id, "npcDir": change.Direction})
		}
	}
	h.openMenuBattle(ctx, character.ID, battle)
	return nil, nil
}
