// Keeps a solo battle open for a browser player whose connection dropped, because a phone loses its
// network often. The battle waits without a turn clock and counts as lost when the time is up.
package main

import (
	"context"
	"strconv"
	"sync"
	"time"

	"go.uber.org/zap"

	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/infrastructure/rtmp"
)

const battleReturnTime = 60 * time.Second

type battleKeeper interface {
	GetPlayerBattle(charID int64) (*combat.Battle, error)
	HandleCharacterDisconnect(ctx context.Context, charID int64) (string, bool, error)
}

type battleClock interface {
	ClearBattleDeadlines(battleID string)
}

type onlinePlayers interface {
	GetConnectionByCharacterID(characterID string) *rtmp.Connection
}

type battleReturn struct {
	battles battleKeeper
	clock   battleClock
	online  onlinePlayers
	log     *zap.Logger
	wait    time.Duration
	mu      sync.Mutex
	timers  map[int64]*time.Timer
}

func newBattleReturn(battles battleKeeper, clock battleClock, online onlinePlayers, log *zap.Logger) *battleReturn {
	return &battleReturn{battles: battles, clock: clock, online: online, log: log, wait: battleReturnTime, timers: map[int64]*time.Timer{}}
}

func (r *battleReturn) left(ctx context.Context, conn *rtmp.Connection, charID int64) (string, error) {
	battle, err := r.battles.GetPlayerBattle(charID)
	if err != nil || battle == nil || !r.waits(conn, battle) {
		battleID, _, err := r.battles.HandleCharacterDisconnect(ctx, charID)
		return battleID, err
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	if old := r.timers[charID]; old != nil {
		old.Stop()
	}
	var timer *time.Timer
	timer = time.AfterFunc(r.wait, func() { r.expire(charID, battle, &timer) })
	r.timers[charID] = timer
	return battle.ID, nil
}

func (r *battleReturn) waits(conn *rtmp.Connection, battle *combat.Battle) bool {
	transport := conn.GetTransport()
	if transport == nil || transport.Kind() != "websocket" || !battle.IsActive() || battle.CountAlivePlayerCharacters() != 1 {
		return false
	}
	return !battle.Snapshot(0).Ended
}

func (r *battleReturn) expire(charID int64, battle *combat.Battle, timer **time.Timer) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.timers[charID] != *timer {
		return
	}
	delete(r.timers, charID)
	if !battle.IsActive() {
		return
	}
	conn := r.online.GetConnectionByCharacterID(strconv.FormatInt(charID, 10))
	if conn != nil && conn.GetBattleID() == battle.ID {
		return
	}
	if _, _, err := r.battles.HandleCharacterDisconnect(context.Background(), charID); err != nil {
		r.log.Warn("Battle of an absent player not closed", zap.Int64("character_id", charID), zap.Error(err))
	}
	r.clock.ClearBattleDeadlines(battle.ID)
}
