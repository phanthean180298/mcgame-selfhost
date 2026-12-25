// Copies of the characters who played, every two hours on the even hour in Vietnam and at sign-in.
// Before a round everything still in memory is written to the database. A round goes through the
// players in small groups with a pause in between, so the game does not feel it. The database
// skips a character that did not change since the last copy, and old copies are removed by day.
package snapshot

import (
	"context"
	"slices"
	"sync"
	"time"

	"go.uber.org/zap"

	"mcgame-server/internal/application/center"
)

const (
	every         = 2 * time.Hour
	vietnamOffset = 7 * time.Hour
	groupSize     = 25
	groupPause    = 200 * time.Millisecond
	signInLimit   = 3 * time.Second
)

type Store interface {
	Take(ctx context.Context, characterIDs []int64) (int, error)
	TakeAtSignIn(ctx context.Context, characterID int64) error
	Purge(ctx context.Context, days int) (int64, error)
}

type Players interface {
	SaveAllDirty(ctx context.Context) (*center.SaveStats, error)
	GetCachedPlayerIDs() []int64
}

type Service struct {
	store   Store
	players Players
	days    func() int
	pause   time.Duration
	logger  *zap.Logger
	mu      sync.Mutex
	played  map[int64]bool
}

func NewService(store Store, players Players, days func() int, logger *zap.Logger) *Service {
	return &Service{store: store, players: players, days: days, pause: groupPause, logger: logger, played: map[int64]bool{}}
}

func (s *Service) BeforeSignIn(ctx context.Context, characterID int64) {
	s.mu.Lock()
	s.played[characterID] = true
	s.mu.Unlock()

	ctx, cancel := context.WithTimeout(ctx, signInLimit)
	defer cancel()
	if err := s.store.TakeAtSignIn(ctx, characterID); err != nil {
		s.logger.Error("No copy of the character at sign-in", zap.Int64("character_id", characterID), zap.Error(err))
	}
}

func (s *Service) Run(ctx context.Context) {
	for {
		timer := time.NewTimer(untilNext(time.Now()))
		select {
		case <-ctx.Done():
			timer.Stop()
			return
		case <-timer.C:
		}
		s.round(ctx)
	}
}

func untilNext(now time.Time) time.Duration {
	local := now.Add(vietnamOffset)
	return local.Truncate(every).Add(every).Sub(local)
}

func (s *Service) round(ctx context.Context) {
	started := time.Now()
	if _, err := s.players.SaveAllDirty(ctx); err != nil {
		s.logger.Error("Players not saved before the copies", zap.Error(err))
	}
	ids := s.takePlayed()
	taken := 0
	for group := range slices.Chunk(ids, groupSize) {
		n, err := s.store.Take(ctx, group)
		if err != nil {
			s.logger.Error("Copies of a group of characters failed", zap.Int64s("character_ids", group), zap.Error(err))
			s.putBack(group)
		}
		taken += n
		select {
		case <-ctx.Done():
			return
		case <-time.After(s.pause):
		}
	}
	gone, err := s.store.Purge(ctx, s.days())
	if err != nil {
		s.logger.Error("Old copies not removed", zap.Error(err))
	}
	s.logger.Info("Copies of the characters taken", zap.Int("played", len(ids)), zap.Int("taken", taken),
		zap.Int64("removed", gone), zap.Duration("took", time.Since(started)))
}

func (s *Service) takePlayed() []int64 {
	s.mu.Lock()
	defer s.mu.Unlock()
	online := s.players.GetCachedPlayerIDs()
	for _, id := range online {
		s.played[id] = true
	}
	ids := make([]int64, 0, len(s.played))
	for id := range s.played {
		ids = append(ids, id)
	}
	s.played = map[int64]bool{}
	slices.Sort(ids)
	return ids
}

func (s *Service) putBack(ids []int64) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, id := range ids {
		s.played[id] = true
	}
}
