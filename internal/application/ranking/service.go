// Ranking boards of the activity panel. All boards are read from the database every ten minutes
// and served from memory, so opening the panel never costs a query.
package ranking

import (
	"context"
	"sync/atomic"
	"time"

	"go.uber.org/zap"
)

const (
	NineBoss        = "nineBoss"
	BoardSize       = 50
	refreshInterval = 10 * time.Minute
)

var Categories = []string{"exp", "money", "pop", "achPoint", NineBoss}

type Entry struct {
	CharacterID int64
	Name        string
	Guild       string
	Value       int64
}

type Store interface {
	Board(ctx context.Context, category string, limit int) ([]Entry, error)
}

type Service struct {
	store  Store
	boards atomic.Pointer[map[string][]Entry]
	logger *zap.Logger
}

func NewService(store Store, logger *zap.Logger) *Service {
	return &Service{store: store, logger: logger}
}

func (s *Service) Board(category string) []Entry {
	boards := s.boards.Load()
	if boards == nil {
		return nil
	}
	return (*boards)[category]
}

func (s *Service) Refresh(ctx context.Context) error {
	next := make(map[string][]Entry, len(Categories))
	for _, category := range Categories {
		entries, err := s.store.Board(ctx, category, BoardSize)
		if err != nil {
			return err
		}
		next[category] = entries
	}
	s.boards.Store(&next)
	return nil
}

func (s *Service) Run(ctx context.Context) {
	ticker := time.NewTicker(refreshInterval)
	defer ticker.Stop()
	for {
		if err := s.Refresh(ctx); err != nil && ctx.Err() == nil {
			s.logger.Error("Rankings not refreshed, the previous boards stay", zap.Error(err))
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}
