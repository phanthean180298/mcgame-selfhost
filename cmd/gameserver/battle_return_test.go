package main

import (
	"context"
	"sync/atomic"
	"testing"
	"time"

	"go.uber.org/zap"

	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/infrastructure/rtmp"
)

type kindOnly struct {
	rtmp.Transport
	kind string
}

func (k kindOnly) Kind() string { return k.kind }

type fakeBattles struct {
	battle *combat.Battle
	conn   atomic.Pointer[rtmp.Connection]
	closed atomic.Int32
}

func (f *fakeBattles) GetPlayerBattle(int64) (*combat.Battle, error) { return f.battle, nil }
func (f *fakeBattles) HandleCharacterDisconnect(context.Context, int64) (string, bool, error) {
	f.closed.Add(1)
	return f.battle.ID, true, nil
}
func (f *fakeBattles) ClearBattleDeadlines(string)                        {}
func (f *fakeBattles) GetConnectionByCharacterID(string) *rtmp.Connection { return f.conn.Load() }

func soloBattle() *combat.Battle {
	battle := combat.NewBattle(combat.BattleTypePVE, 1)
	player := combat.NewParticipant("5", "", combat.SidePlayer, false)
	player.EntityType = combat.ParticipantTypeCharacter
	battle.AddParticipant(player)
	battle.AddParticipant(combat.NewParticipant("npc", "", combat.SideEnemy, true))
	battle.Start()
	return battle
}

func TestBattleWaitsOnlyForBrowserPlayers(t *testing.T) {
	const wait = 60 * time.Millisecond
	for name, c := range map[string]struct {
		kind           string
		returns        bool
		atOnce, atLast int32
	}{
		"flash player leaves":       {"rtmp", false, 1, 1},
		"browser player stays away": {"websocket", false, 0, 1},
		"browser player comes back": {"websocket", true, 0, 0},
	} {
		t.Run(name, func(t *testing.T) {
			f := &fakeBattles{battle: soloBattle()}
			r := newBattleReturn(f, f, f, zap.NewNop())
			r.wait = wait
			conn := rtmp.NewConnection(1, nil, nil, zap.NewNop())
			conn.SetTransport(kindOnly{kind: c.kind})
			if id, err := r.left(t.Context(), conn, 5); err != nil || id != f.battle.ID {
				t.Fatalf("left = %q, %v", id, err)
			}
			if got := f.closed.Load(); got != c.atOnce {
				t.Fatalf("closed %d times at once", got)
			}
			if c.returns {
				back := rtmp.NewConnection(2, nil, nil, zap.NewNop())
				back.SetBattleID(f.battle.ID)
				f.conn.Store(back)
			}
			time.Sleep(3 * wait)
			if got := f.closed.Load(); got != c.atLast {
				t.Fatalf("closed %d times at last", got)
			}
		})
	}
}
