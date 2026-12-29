// Open-sourced by BaoLT

// BattleService runs background tasks for battle management.
// Periodically checks for turn timeouts, processes NPC turns, and cleans up stale battles.
// Uses ticker pattern with graceful shutdown via stopChan. A round played for an absent player
// ends the battle or starts the next turn, exactly like a round the players asked for.
package battle

import (
	"context"
	"sync"
	"time"

	"mcgame-server/internal/domain/combat"

	"go.uber.org/zap"
)

const (
	DefaultTurnTimeout     = 30 * time.Second
	DefaultPVPTurnTimeout  = 25 * time.Second
	DefaultCheckInterval   = 5 * time.Second
	DefaultStaleTimeout    = 10 * time.Minute
	DefaultCleanupInterval = 1 * time.Minute
)

type BattleRepositoryInterface interface {
	GetAllActive() []*combat.Battle
	GetByID(battleID string) (*combat.Battle, error)
	Remove(battleID string) error
}

type TurnTimeoutHandler interface {
	HandleTurnTimeout(ctx context.Context, battle *combat.Battle, participantID string) (*combat.RoundResult, error)
}

type BattleFinisher interface {
	EndBattle(ctx context.Context, battle *combat.Battle, winner combat.Side) *combat.BattleResult
}

type DepartedSender interface {
	SendDepartedHome(ctx context.Context, battle *combat.Battle, rounds [][]map[string]interface{})
}

type ConnectionSender interface {
	SendCallback(method string, args ...interface{}) error
}

type BattleStats struct {
	ActiveBattles   int
	TimeoutCount    int
	CleanedUpCount  int
	ProcessedRounds int
}

type Config struct {
	TurnTimeout     time.Duration
	CheckInterval   time.Duration
	StaleTimeout    time.Duration
	CleanupInterval time.Duration
}

func DefaultConfig() Config {
	return Config{
		TurnTimeout:     DefaultTurnTimeout,
		CheckInterval:   DefaultCheckInterval,
		StaleTimeout:    DefaultStaleTimeout,
		CleanupInterval: DefaultCleanupInterval,
	}
}

type deadlineEntry struct {
	deadline time.Time
	duration time.Duration
	conn     ConnectionSender
}

type Service struct {
	battleRepo     BattleRepositoryInterface
	timeoutHandler TurnTimeoutHandler
	battleFinisher BattleFinisher
	departed       DepartedSender
	config         Config
	stopChan       chan struct{}
	stopOnce       sync.Once
	running        sync.WaitGroup
	logger         *zap.Logger

	mu    sync.RWMutex
	stats BattleStats

	turnDeadlines map[string]deadlineEntry
	deadlineMu    sync.RWMutex
}

func NewService(
	repo BattleRepositoryInterface,
	timeoutHandler TurnTimeoutHandler,
	config Config,
	logger *zap.Logger,
) *Service {
	return &Service{
		battleRepo:     repo,
		timeoutHandler: timeoutHandler,
		config:         config,
		stopChan:       make(chan struct{}),
		logger:         logger,
		turnDeadlines:  make(map[string]deadlineEntry),
	}
}

func (s *Service) SetBattleFinisher(finisher BattleFinisher) {
	s.battleFinisher = finisher
}

func (s *Service) SetDepartedSender(sender DepartedSender) {
	s.departed = sender
}

type commandHandlerSetter interface {
	SetCommandHandlers(items combat.ItemHandler, catches combat.CatchHandler)
}

func (s *Service) SetCommandHandlers(items combat.ItemHandler, catches combat.CatchHandler) {
	if setter, ok := s.timeoutHandler.(commandHandlerSetter); ok {
		setter.SetCommandHandlers(items, catches)
	}
}

func (s *Service) Start(ctx context.Context) {
	checkTicker := time.NewTicker(s.config.CheckInterval)
	cleanupTicker := time.NewTicker(s.config.CleanupInterval)

	s.running.Add(1)
	go func() {
		defer s.running.Done()
		defer checkTicker.Stop()
		defer cleanupTicker.Stop()

		for {
			select {
			case <-checkTicker.C:
				s.checkTurnTimeouts(ctx)
			case <-cleanupTicker.C:
				s.cleanupStaleBattles(ctx)
			case <-s.stopChan:
				s.logger.Info("BattleService stopping")
				return
			case <-ctx.Done():
				s.logger.Info("BattleService context cancelled")
				return
			}
		}
	}()

	s.logger.Info("BattleService started",
		zap.Duration("check_interval", s.config.CheckInterval),
		zap.Duration("turn_timeout", s.config.TurnTimeout),
		zap.Duration("stale_timeout", s.config.StaleTimeout))
}

func (s *Service) Stop() {
	s.stopOnce.Do(func() {
		close(s.stopChan)
		s.running.Wait()
	})
}

func (s *Service) SetTurnDeadline(battleID string, participantID string, conn ...ConnectionSender) {
	s.SetTurnDeadlineWithDuration(battleID, participantID, s.config.TurnTimeout, conn...)
}

func (s *Service) SetTurnDeadlineWithDuration(battleID string, participantID string, duration time.Duration, conn ...ConnectionSender) {
	s.deadlineMu.Lock()
	defer s.deadlineMu.Unlock()

	key := battleID + ":" + participantID
	entry := deadlineEntry{deadline: time.Now().Add(duration), duration: duration}
	if len(conn) > 0 {
		entry.conn = conn[0]
	}
	s.turnDeadlines[key] = entry
}

func (s *Service) ClearTurnDeadline(battleID string, participantID string) {
	s.deadlineMu.Lock()
	defer s.deadlineMu.Unlock()

	key := battleID + ":" + participantID
	delete(s.turnDeadlines, key)
}

func (s *Service) ClearBattleDeadlines(battleID string) {
	s.deadlineMu.Lock()
	defer s.deadlineMu.Unlock()

	for key := range s.turnDeadlines {
		if len(key) > len(battleID) && key[:len(battleID)+1] == battleID+":" {
			delete(s.turnDeadlines, key)
		}
	}
}

func (s *Service) GetRemainingTime(battleID string, participantID string) time.Duration {
	s.deadlineMu.RLock()
	defer s.deadlineMu.RUnlock()

	key := battleID + ":" + participantID
	entry, exists := s.turnDeadlines[key]
	if !exists {
		return 0
	}

	remaining := time.Until(entry.deadline)
	if remaining < 0 {
		return 0
	}
	return remaining
}

func (s *Service) checkTurnTimeouts(ctx context.Context) {
	for battleID, participantID := range s.overdueBattles(time.Now()) {
		battle, err := s.battleRepo.GetByID(battleID)
		if err != nil {
			s.ClearBattleDeadlines(battleID)
			continue
		}
		s.playOverdueRound(ctx, battle, participantID)
	}
}

func (s *Service) overdueBattles(now time.Time) map[string]string {
	s.deadlineMu.RLock()
	defer s.deadlineMu.RUnlock()

	overdue := make(map[string]string)
	for key, entry := range s.turnDeadlines {
		if parts := splitKey(key); len(parts) == 2 && now.After(entry.deadline) {
			overdue[parts[0]] = parts[1]
		}
	}
	return overdue
}

func (s *Service) playOverdueRound(ctx context.Context, battle *combat.Battle, participantID string) {
	defer battle.LockTurn()()

	waiting := s.takeDeadlines(battle.ID)
	if !battle.IsActive() || s.timeoutHandler == nil {
		return
	}
	result, err := s.timeoutHandler.HandleTurnTimeout(ctx, battle, participantID)
	if err != nil || result == nil {
		s.logger.Warn("Failed to handle turn timeout",
			zap.String("battle_id", battle.ID),
			zap.String("participant_id", participantID),
			zap.Error(err))
		return
	}
	s.incrementTimeoutCount()

	for _, entry := range waiting {
		if entry.conn != nil {
			battle.AddWatcher(entry.conn)
		}
	}
	if !result.BattleEnded {
		s.startNextTurn(battle, waiting)
	}
	s.finishRound(ctx, battle, result)
}

func (s *Service) takeDeadlines(battleID string) map[string]deadlineEntry {
	s.deadlineMu.Lock()
	defer s.deadlineMu.Unlock()

	taken := make(map[string]deadlineEntry)
	for key, entry := range s.turnDeadlines {
		if parts := splitKey(key); len(parts) == 2 && parts[0] == battleID {
			taken[parts[1]] = entry
			delete(s.turnDeadlines, key)
		}
	}
	return taken
}

func (s *Service) startNextTurn(battle *combat.Battle, waiting map[string]deadlineEntry) {
	for participantID, entry := range waiting {
		participant := battle.GetParticipant(participantID)
		if participant == nil || !participant.IsAlive || entry.conn == nil {
			continue
		}
		s.SetTurnDeadlineWithDuration(battle.ID, participantID, entry.duration, entry.conn)
		_ = entry.conn.SendCallback("onCmdReady", participant.Position)
	}
}

func (s *Service) ProcessPendingRound(ctx context.Context, battle *combat.Battle, participantID string) error {
	if battle == nil || s.timeoutHandler == nil {
		return nil
	}
	defer battle.LockTurn()()
	if !battle.IsActive() {
		return nil
	}

	result, err := s.timeoutHandler.HandleTurnTimeout(ctx, battle, participantID)
	if err != nil || result == nil {
		return err
	}
	s.finishRound(ctx, battle, result)
	return nil
}

func (s *Service) finishRound(ctx context.Context, battle *combat.Battle, result *combat.RoundResult) {
	s.finalizeTimedOutBattle(ctx, battle, result)

	playbackRounds := combat.BuildPlaybackRounds(result.Actions)
	if s.departed != nil {
		s.departed.SendDepartedHome(ctx, battle, playbackRounds)
	}
	if result.BattleEnded {
		playbackRounds = append(playbackRounds, []map[string]interface{}{{
			"end":    true,
			"type":   endReportType(battle),
			"result": clientBattleResult(result),
		}})
	}
	nestedActions := make([]interface{}, 0, len(playbackRounds))
	for _, round := range playbackRounds {
		nestedActions = append(nestedActions, round)
	}
	battle.BroadcastToWatchers("onBattlePlayList", nestedActions)
}

func endReportType(battle *combat.Battle) int {
	if battle.BattleType == combat.BattleTypeStarInstance {
		return 1
	}
	return 0
}

func clientBattleResult(result *combat.RoundResult) int {
	switch {
	case result.PlayerFled:
		return 2
	case result.Winner == combat.SidePlayer:
		return 1
	default:
		return 0
	}
}

func (s *Service) finalizeTimedOutBattle(ctx context.Context, battle *combat.Battle, result *combat.RoundResult) {
	if battle == nil || result == nil || !result.BattleEnded {
		return
	}

	if s.battleFinisher != nil {
		s.battleFinisher.EndBattle(ctx, battle, result.Winner)
	} else if battle.Result == nil {
		battle.End(&combat.BattleResult{
			WinnerSide:       result.Winner,
			ItemRewards:      []combat.ItemDrop{},
			PetRewards:       []combat.PetReward{},
			CharacterRewards: map[int64]*combat.CharacterReward{},
		})
	}

	battle.SetRoundComplete()
	s.ClearBattleDeadlines(battle.ID)
}

func (s *Service) cleanupStaleBattles(ctx context.Context) {
	battles := s.battleRepo.GetAllActive()
	now := time.Now()
	cleanedUp := 0

	for _, battle := range battles {
		if battle.StartedAt == nil {
			continue
		}

		if now.Sub(*battle.StartedAt) > s.config.StaleTimeout {
			battle.Cancel()
			if err := s.battleRepo.Remove(battle.ID); err != nil {
				s.logger.Warn("Failed to remove stale battle",
					zap.String("battle_id", battle.ID),
					zap.Error(err))
				continue
			}

			s.ClearBattleDeadlines(battle.ID)
			cleanedUp++

			s.logger.Info("Stale battle cleaned up",
				zap.String("battle_id", battle.ID),
				zap.Int("round", battle.CurrentRound))
		}
	}

	if cleanedUp > 0 {
		s.mu.Lock()
		s.stats.CleanedUpCount += cleanedUp
		s.mu.Unlock()
	}
}

func (s *Service) incrementTimeoutCount() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.stats.TimeoutCount++
}

func (s *Service) GetStats() BattleStats {
	s.mu.RLock()
	defer s.mu.RUnlock()

	battles := s.battleRepo.GetAllActive()
	return BattleStats{
		ActiveBattles:   len(battles),
		TimeoutCount:    s.stats.TimeoutCount,
		CleanedUpCount:  s.stats.CleanedUpCount,
		ProcessedRounds: s.stats.ProcessedRounds,
	}
}

func (s *Service) OnRoundProcessed() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.stats.ProcessedRounds++
}

func splitKey(key string) []string {
	for i := len(key) - 1; i >= 0; i-- {
		if key[i] == ':' {
			return []string{key[:i], key[i+1:]}
		}
	}
	return []string{key}
}
