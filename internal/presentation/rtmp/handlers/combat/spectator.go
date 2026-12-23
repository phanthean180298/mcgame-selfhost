// Watching another player's battle from the target menu. A spectator only receives the rounds and never acts.
// The client stays in the battle view until it is told to leave, so the end message follows the last rounds
// after enough time to play them.
package combat

import (
	"strconv"
	"sync"
	"time"

	combatdomain "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	spectatorStepTime = 1500 * time.Millisecond
	spectatorMaxWait  = 20 * time.Second
	noteNotFighting   = "Đối phương không trong trận chiến."
	noteSelfFighting  = "Bạn đang trong trận chiến, không thể xem."
	noteOtherMap      = "Đối phương không cùng bản đồ với bạn."
)

type spectator struct {
	target combatdomain.BattleWatcher
	battle *combatdomain.Battle
	after  func(time.Duration, func())
	gone   func(*spectator)
	once   sync.Once
}

func (s *spectator) SendCallback(method string, args ...interface{}) error {
	if err := s.target.SendCallback(method, args...); err != nil {
		s.leave(false)
		return err
	}
	if wait, over := lastRound(args); over {
		s.after(wait, func() { s.leave(true) })
	}
	return nil
}

func (s *spectator) leave(tell bool) {
	s.once.Do(func() {
		s.gone(s)
		if tell {
			_ = s.target.SendCallback("onWatchEnd", nil)
		}
	})
}

func lastRound(args []interface{}) (time.Duration, bool) {
	if len(args) == 0 {
		return 0, false
	}
	rounds, ok := args[0].([]interface{})
	if !ok {
		return 0, false
	}
	steps := 0
	for _, round := range rounds {
		actions, _ := round.([]map[string]interface{})
		steps += len(actions)
		for _, action := range actions {
			if over, _ := action["end"].(bool); over {
				return min(time.Duration(steps)*spectatorStepTime, spectatorMaxWait), true
			}
		}
	}
	return 0, false
}

func (h *Handler) StartWatch(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	targetID, ok := args[0].(float64)
	if !ok || targetID <= 0 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	refuse := func(text string) (interface{}, error) {
		return nil, ctx.Connection.SendCallback("onMidNote", text)
	}
	if id := ctx.Connection.GetBattleID(); id != "" {
		if own, err := h.combatService.GetBattle(id); err == nil && own != nil && !own.IsEnded() {
			return refuse(noteSelfFighting)
		}
	}
	target := h.rtmpServer.GetConnectionByCharacterID(strconv.FormatInt(int64(targetID), 10))
	if target == nil || target == ctx.Connection || target.GetBattleID() == "" {
		return refuse(noteNotFighting)
	}
	ownMap, _ := ctx.Connection.GetSceneInfo()
	otherMap, _ := target.GetSceneInfo()
	if ownMap != otherMap || ctx.Connection.GetChannelID() != target.GetChannelID() {
		return refuse(noteOtherMap)
	}
	battle, err := h.combatService.GetBattle(target.GetBattleID())
	if err != nil || battle == nil || battle.IsEnded() {
		return refuse(noteNotFighting)
	}
	h.stopWatching(ctx.Connection)
	viewer := &spectator{
		target: ctx.Connection,
		battle: battle,
		after:  func(wait time.Duration, run func()) { time.AfterFunc(wait, run) },
	}
	viewer.gone = func(s *spectator) {
		battle.RemoveWatcher(s)
		h.spectators.CompareAndDelete(ctx.Connection, s)
	}
	h.spectators.Store(ctx.Connection, viewer)
	err = ctx.Connection.SendCallback("onWatch", map[string]interface{}{
		"battleFieldId": battle.BattleFieldID,
		"cList":         battle.ToDTO()["cList"],
		"guest":         false,
		"sneakFlag":     0,
		"bossFlag":      false,
		"airBattle":     false,
		"mapId":         battle.MapID,
	})
	if err != nil {
		viewer.leave(false)
		return nil, err
	}
	battle.AddWatcher(viewer)
	h.logger.Info("StartWatch", zap.String("battle_id", battle.ID), zap.String("character_id", ctx.CharacterID))
	return nil, nil
}

func (h *Handler) stopWatching(conn *rtmp.Connection) {
	if viewer, ok := h.spectators.Load(conn); ok {
		viewer.(*spectator).leave(false)
	}
}
