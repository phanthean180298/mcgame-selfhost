// Rounds played for absent players: the end is settled and shown once, and a battle that goes on
// gets a new deadline so that it can never stand still.
package battle

import (
	"context"
	"sync"
	"testing"
	"time"

	"mcgame-server/internal/domain/combat"

	"go.uber.org/zap"
)

type playerScreen struct {
	mu    sync.Mutex
	calls map[string][]any
}

func (p *playerScreen) SendCallback(method string, args ...any) error {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.calls[method] = append(p.calls[method], args...)
	return nil
}

func overdueBattle(t *testing.T, round combat.RoundResult) (*Service, *mockBattleFinisher, *playerScreen, *combat.Battle) {
	t.Helper()
	repo := newMockBattleRepo()
	battle := combat.NewBattle(combat.BattleTypePVE, 1)
	player := combat.NewParticipant("7", "player", combat.SidePlayer, false)
	player.EntityType, player.IsAlive = combat.ParticipantTypeCharacter, true
	battle.AddParticipant(player)
	battle.Start()
	repo.Store(battle)
	finisher := &mockBattleFinisher{}
	timeout := TurnTimeoutHandlerFunc(func(context.Context, *combat.Battle, string) (*combat.RoundResult, error) { return &round, nil })
	service := NewService(repo, timeout, DefaultConfig(), zap.NewNop())
	service.SetBattleFinisher(finisher)
	screen := &playerScreen{calls: map[string][]any{}}
	battle.AddWatcher(screen)
	service.SetTurnDeadlineWithDuration(battle.ID, "7", -time.Second, screen)
	return service, finisher, screen, battle
}

func TestOverdueRoundThatEndsIsSettledAndShownOnce(t *testing.T) {
	service, finisher, screen, battle := overdueBattle(t, combat.RoundResult{BattleEnded: true, Winner: combat.SideEnemy})
	service.checkTurnTimeouts(context.Background())
	service.checkTurnTimeouts(context.Background())
	if finisher.called != 1 || battle.IsActive() {
		t.Fatalf("settled %d times, active %v", finisher.called, battle.IsActive())
	}
	shown := screen.calls["onBattlePlayList"]
	if len(shown) != 1 {
		t.Fatalf("shown %d times", len(shown))
	}
	end := shown[0].([]any)[0].([]map[string]any)[0]
	if end["result"] != 0 || end["type"] != 0 || end["end"] != true {
		t.Fatalf("a lost battle is shown as %v", end)
	}
}

func TestOverdueRoundStartsTheNextTurn(t *testing.T) {
	service, finisher, screen, battle := overdueBattle(t, combat.RoundResult{})
	service.checkTurnTimeouts(context.Background())
	service.deadlineMu.RLock()
	_, waiting := service.turnDeadlines[battle.ID+":7"]
	service.deadlineMu.RUnlock()
	if !waiting || finisher.called != 0 || len(screen.calls["onCmdReady"]) != 1 {
		t.Fatalf("waiting %v, settled %d, ready %d", waiting, finisher.called, len(screen.calls["onCmdReady"]))
	}
}
