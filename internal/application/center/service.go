// Open-sourced by BaoLT

// CenterService runs background tasks for player data persistence.
// Periodically saves dirty player data from cache to database.
// Stop waits for a running save, saves everyone once more (with retries) and reports what is left.
package center

import (
	"context"
	"fmt"
	"sync"
	"time"

	"go.uber.org/zap"
)

const finalSaveAttempts = 3

type PlayerCacheInterface interface {
	SaveAllDirty(ctx context.Context) (*SaveStats, error)
	Stats() map[string]int
}

type SaveStats struct {
	TotalCached int
	DirtyCount  int
	SavedCount  int
}

type Service struct {
	playerCache     PlayerCacheInterface
	persistInterval time.Duration
	stopChan        chan struct{}
	stopOnce        sync.Once
	done            chan struct{}
	logger          *zap.Logger
	roundMu         sync.Mutex
	lastRound       saveRound
}

func NewService(cache PlayerCacheInterface, interval time.Duration, logger *zap.Logger) *Service {
	return &Service{
		playerCache:     cache,
		persistInterval: interval,
		stopChan:        make(chan struct{}),
		done:            make(chan struct{}),
		logger:          logger,
		lastRound:       saveRound{at: time.Now()},
	}
}

func (s *Service) Start(ctx context.Context) {
	ticker := time.NewTicker(s.persistInterval)
	go func() {
		defer close(s.done)
		defer ticker.Stop()
		for {
			select {
			case <-ticker.C:
				s.persistAllCachedPlayers(ctx)
			case <-s.stopChan:
				return
			case <-ctx.Done():
				s.logger.Info("CenterService context cancelled, performing final save")
				s.persistAllCachedPlayers(context.WithoutCancel(ctx))
				return
			}
		}
	}()
	s.logger.Info("CenterService started",
		zap.Duration("persist_interval", s.persistInterval))
}

func (s *Service) Stop(ctx context.Context) error {
	s.stopOnce.Do(func() { close(s.stopChan) })

	select {
	case <-s.done:
	case <-ctx.Done():
		return fmt.Errorf("running save did not finish: %w", ctx.Err())
	}

	var unsaved int
	for attempt := 0; attempt < finalSaveAttempts; attempt++ {
		stats, err := s.playerCache.SaveAllDirty(ctx)
		if err != nil {
			return fmt.Errorf("final save: %w", err)
		}
		unsaved = stats.DirtyCount - stats.SavedCount
		if unsaved == 0 {
			s.logger.Info("Final save completed", zap.Int("saved_count", stats.SavedCount))
			return nil
		}
	}
	return fmt.Errorf("final save left %d players unsaved", unsaved)
}

func (s *Service) persistAllCachedPlayers(ctx context.Context) {
	stats, err := s.playerCache.SaveAllDirty(ctx)
	s.recordRound(stats, err)
	if err != nil {
		s.logger.Error("Failed to persist cached players", zap.Error(err))
		return
	}
	if stats.SavedCount > 0 || stats.DirtyCount > 0 {
		s.logger.Info("Periodic persistence completed",
			zap.Int("total_cached", stats.TotalCached),
			zap.Int("dirty_count", stats.DirtyCount),
			zap.Int("saved_count", stats.SavedCount))
	}
}
