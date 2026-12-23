// Open-sourced by BaoLT

// Score boards of the activities: one row per character and board, counted within a period such as a day
// or a week. A new period starts from nothing.
package scoreboard

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"mcgame-server/internal/domain/activity"
)

const (
	topSize   = 20
	attempts  = 3
	Always    = "always"
	dayFormat = "2006-01-02"
)

var ErrRetry = errors.New("score changed at the same time")

type Entry struct {
	CharacterID int64
	Name        string
	Score       int64
}

type Boards interface {
	TopScores(ctx context.Context, board, period string, lowest bool, limit int) ([]Entry, error)
}

type score struct {
	Period string `json:"period"`
	Score  int64  `json:"score"`
}

type Service struct {
	states activity.States
	boards Boards
	now    func() time.Time
}

func NewService(states activity.States, boards Boards) *Service {
	return &Service{states: states, boards: boards, now: time.Now}
}

func (s *Service) Today() string { return s.now().Format(dayFormat) }

func (s *Service) Week() string {
	year, week := s.now().ISOWeek()
	return fmt.Sprintf("%d-W%02d", year, week)
}

func (s *Service) change(ctx context.Context, charID int64, board, period string, next func(old int64) int64) error {
	for range attempts {
		version, raw, err := s.states.Get(ctx, charID, board)
		if err != nil {
			return fmt.Errorf("load score %s: %w", board, err)
		}
		saved := score{}
		if len(raw) > 0 {
			if err := json.Unmarshal(raw, &saved); err != nil {
				return fmt.Errorf("read score %s: %w", board, err)
			}
		}
		if saved.Period != period {
			saved = score{Period: period}
		}
		updated := next(saved.Score)
		if updated == saved.Score {
			return nil
		}
		saved.Score = updated
		text, err := json.Marshal(saved)
		if err != nil {
			return fmt.Errorf("write score %s: %w", board, err)
		}
		done, err := s.states.Save(ctx, charID, board, version, text)
		if err != nil {
			return fmt.Errorf("save score %s: %w", board, err)
		}
		if done {
			return nil
		}
	}
	return ErrRetry
}

func (s *Service) Add(ctx context.Context, charID int64, board, period string, amount int64) error {
	return s.change(ctx, charID, board, period, func(old int64) int64 { return old + max(amount, 0) })
}

func (s *Service) Highest(ctx context.Context, charID int64, board, period string, value int64) error {
	return s.change(ctx, charID, board, period, func(old int64) int64 { return max(old, value) })
}

func (s *Service) Own(ctx context.Context, charID int64, board, period string) (int64, error) {
	own := int64(0)
	err := s.change(ctx, charID, board, period, func(old int64) int64 {
		own = old
		return old
	})
	return own, err
}

func (s *Service) Lowest(ctx context.Context, charID int64, board, period string, value int64) error {
	return s.change(ctx, charID, board, period, func(old int64) int64 {
		if old == 0 {
			return value
		}
		return min(old, value)
	})
}

func (s *Service) Top(ctx context.Context, board, period string, lowest bool) ([]Entry, error) {
	return s.boards.TopScores(ctx, board, period, lowest, topSize)
}
