// "Võ Đài Đông Huyền": the sign-up with its fee, the way in and out, and what a win over an invader pays by its script.
// The place is reserved before the fee is taken and given back when the fee is not paid, so nobody pays twice.
package activity

import (
	"context"
	"errors"
	"slices"
	"time"

	"mcgame-server/internal/application/dongxuan"
	"mcgame-server/internal/application/outbreak"
	domainchar "mcgame-server/internal/domain/character"
	combatdomain "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/domain/eventplan"
	"mcgame-server/internal/gamedata/predef"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

var errArenaMoney = errors.New("not enough silver for the arena")

var arenaMessages = map[error]string{
	dongxuan.ErrClosed:    "Võ Đài Đông Huyền mở {days}, báo danh từ {open}, thi đấu {+10}-{close}",
	dongxuan.ErrLevel:     "Cần đạt cấp 50 trở lên",
	dongxuan.ErrSigned:    "Bạn đã báo danh rồi",
	dongxuan.ErrNoSignUp:  "Bạn chưa báo danh Võ Đài Đông Huyền",
	dongxuan.ErrNotYet:    "{+10} mới có thể vào võ đài",
	errArenaMoney:         "Không đủ 300000 bạc để báo danh",
	pkgerrors.ErrInBattle: "Không thể thao tác khi đang chiến đấu",
}

func (h *Handler) registerArena(dispatcher *rtmp.RPCDispatcher) {
	dispatcher.Register("dxdRegister", h.SignUpArena)
	dispatcher.Register("dxdGetIn", h.EnterArena)
}

func (h *Handler) StartArena(ctx context.Context, event *dongxuan.Event, invaders *outbreak.Raid, tickets *dongxuan.Tickets) {
	h.arena, h.arenaRaid, h.arenaTickets = event, invaders, tickets
	h.addRaid(invaders, raidRule{allow: h.mayFightInvader, prepare: h.strengthenFighters, won: h.beatInvader})
	go invaders.Run(ctx, arenaStage{raidStage{h, invaders}})
	go h.runArenaClock(ctx)
}

func (h *Handler) arenaPlayer(ctx *rtmp.RPCContext, method string) (*domainchar.Character, error) {
	character, err := h.gamePlayer(ctx, method)
	if err != nil {
		return nil, err
	}
	if h.arena == nil {
		return nil, pkgerrors.ErrSystemError
	}
	return character, nil
}

func (h *Handler) refuseArena(ctx *rtmp.RPCContext, characterID int64, err error) error {
	for known, text := range arenaMessages {
		if errors.Is(err, known) {
			return ctx.Connection.SendCallback("onSystemSay", eventplan.Fill(eventplan.Arena, text))
		}
	}
	h.logger.Error("arena call failed", zap.String("method", ctx.Method), zap.Int64("character_id", characterID), zap.Error(err))
	return ctx.Connection.SendCallback("onSystemSay", "Thao tác chưa thành công, hãy thử lại")
}

func (h *Handler) SignUpArena(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	character, err := h.arenaPlayer(ctx, "dxdRegister")
	if err != nil {
		return nil, err
	}
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidInput
	}
	if agreed, ok := args[len(args)-1].(bool); !ok || !agreed {
		return nil, nil
	}
	return nil, h.signUpArena(ctx, character)
}

func (h *Handler) SignUpArenaAtGuard(ctx *rtmp.RPCContext) error {
	character, err := h.arenaPlayer(ctx, "SignUpArenaAtGuard")
	if err != nil {
		return err
	}
	return h.signUpArena(ctx, character)
}

func (h *Handler) signUpArena(ctx *rtmp.RPCContext, character *domainchar.Character) error {
	h.restoreArenaTicket(ctx.Context, character.ID)
	joined, err := h.arena.Reserve(character.ID, character.Level)
	if err != nil {
		return h.refuseArena(ctx, character.ID, err)
	}
	if err := h.payArenaFee(ctx, character.ID); err != nil {
		h.arena.Cancel(character.ID)
		return h.refuseArena(ctx, character.ID, err)
	}
	if err := h.arenaTickets.Keep(ctx.Context, character.ID, dongxuan.Day(time.Now()), joined); err != nil {
		h.logger.Error("arena sign-up not kept for a restart", zap.Int64("character_id", character.ID), zap.Int("side", joined), zap.Error(err))
	}
	h.showArenaIcon(ctx.Connection, character.ID)
	return ctx.Connection.SendCallback("onSystemSay", eventplan.Fill(eventplan.Arena, "Báo danh thành công, bạn thuộc "+arenaSides[joined]+". Bấm lại nút Võ Đài Đông Huyền lúc {+10} để vào."))
}

func (h *Handler) payArenaFee(ctx *rtmp.RPCContext, characterID int64) error {
	character, err := h.characterRepo.FindByID(ctx.Context, characterID)
	if err != nil {
		return err
	}
	if character.Money < dongxuan.Fee {
		return errArenaMoney
	}
	character.Money -= dongxuan.Fee
	if err := h.characterRepo.Update(ctx.Context, character); err != nil {
		return err
	}
	_ = ctx.Connection.SendCallback("onMinusMoney", characterID, "money", dongxuan.Fee, character.Money)
	return nil
}

func (h *Handler) EnterArena(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	return nil, h.EnterArenaAtGuard(ctx)
}

func (h *Handler) EnterArenaAtGuard(ctx *rtmp.RPCContext) error {
	character, err := h.arenaPlayer(ctx, "dxdGetIn")
	if err != nil {
		return err
	}
	if ctx.Connection.IsInBattle() {
		return h.refuseArena(ctx, character.ID, pkgerrors.ErrInBattle)
	}
	h.restoreArenaTicket(ctx.Context, character.ID)
	mapID, err := h.arena.MayEnter(character.ID)
	if err == nil {
		err = h.goToEvent(ctx, character.ID, mapID)
	}
	if err != nil {
		return h.refuseArena(ctx, character.ID, err)
	}
	return nil
}

func (h *Handler) LeaveArena(ctx *rtmp.RPCContext) error {
	for _, mapID := range dongxuan.Maps[dongxuan.Red:] {
		if current, _ := ctx.Connection.GetSceneInfo(); current == mapID {
			return h.leaveEventMap(ctx, mapID)
		}
	}
	return nil
}

func (h *Handler) restoreArenaTicket(ctx context.Context, characterID int64) {
	if dongxuan.PhaseAt(time.Now()) == dongxuan.Closed || h.arena.SideOf(characterID) != 0 {
		return
	}
	joined, err := h.arenaTickets.SideOn(ctx, characterID, dongxuan.Day(time.Now()))
	if err != nil {
		h.logger.Error("arena sign-up not read", zap.Int64("character_id", characterID), zap.Error(err))
		return
	}
	h.arena.Restore(characterID, joined)
}

func (h *Handler) mayFightInvader(roster []int64, monster outbreak.Monster) error {
	for _, id := range roster {
		if side := h.arena.SideOf(id); side == 0 || dongxuan.Maps[side] != monster.MapID {
			return dongxuan.ErrNoSignUp
		}
	}
	_, err := h.arena.MayFight(roster[0], monster.NPC)
	return err
}

func (h *Handler) strengthenFighters(battle *combatdomain.Battle, roster []int64, monster outbreak.Monster) {
	force, err := h.arena.MayFight(roster[0], monster.NPC)
	if err != nil {
		return
	}
	for _, participant := range battle.Participants {
		if participant.Side != combatdomain.SidePlayer {
			continue
		}
		participant.Attack = int(float64(participant.Attack) * force.Attack)
		participant.MagicAttack = int(float64(participant.MagicAttack) * force.Attack)
		if force.Slowed {
			participant.Speed = 0
		}
	}
}

func (h *Handler) beatInvader(roster []int64, monster outbreak.Monster) {
	result, counted := h.arena.Won(monster.NPC, roster)
	if !counted {
		return
	}
	for _, id := range slices.Clone(roster) {
		caller := h.callerOf(id)
		if caller == nil {
			h.logger.Warn("arena prize not given, player is away", zap.Int64("character_id", id))
			continue
		}
		h.giveMazeExp(caller, id, result.Exp)
		h.giveBindMoney(caller, id, result.Money)
	}
	if result.Summon != 0 {
		arenaStage{raidStage{h, h.arenaRaid}}.Appear(h.arenaRaid.Summon(result.Summon, monster.MapID, result.Count))
	}
	h.tellArenaNews(monster.NPC, result, roster[0])
	h.sendArenaScores()
}

func (h *Handler) giveBindMoney(caller *rtmp.RPCContext, id int64, rate float64) {
	character, err := h.characterRepo.FindByID(caller.Context, id)
	if err != nil {
		h.logger.Error("event money not given", zap.Int64("character_id", id), zap.Error(err))
		return
	}
	level := min(max(character.Level, 0), len(predef.BasicGetMoney)-1)
	character.MoneyBind += int64(float64(predef.BasicGetMoney[level]) * rate)
	if err := h.characterRepo.Update(caller.Context, character); err != nil {
		h.logger.Error("event money not saved", zap.Int64("character_id", id), zap.Error(err))
		return
	}
	_ = caller.Connection.SendCallback("onUPP", map[string]interface{}{"moneyBind": character.MoneyBind})
}
