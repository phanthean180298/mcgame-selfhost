// Open-sourced by BaoLT

// Progress of the daily small games. Each game keeps its own record, which starts again every game day.
// A change is written with the version it was read with, so two calls at once cannot both succeed.
package minigame

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"mcgame-server/internal/domain/activity"
	"mcgame-server/internal/gamedata/models"
)

const dayLayout = "2006-01-02"

var (
	ErrRetry     = errors.New("game progress changed at the same time")
	ErrNoPlays   = errors.New("no plays left today")
	ErrTopPlays  = errors.New("no more plays can be bought today")
	ErrPrice     = errors.New("the price changed")
	ErrUnclaimed = errors.New("the last reward is not taken yet")
	ErrNoAward   = errors.New("no reward to take")
	ErrUnknown   = errors.New("unknown game")
	ErrLevel     = errors.New("level too low")
	ErrMove      = errors.New("this move is not allowed")
	ErrFinished  = errors.New("the game is over")
)

type Roll func(n int) int

type Service struct {
	states activity.States
	roll   Roll
	now    func() time.Time
}

func NewService(states activity.States, roll Roll) *Service {
	return &Service{states: states, roll: roll, now: time.Now}
}

type record[T any] struct {
	Day  string `json:"day"`
	Data T      `json:"data"`
}

func load[T any](ctx context.Context, s *Service, charID int64, key string) (int, record[T], error) {
	saved := record[T]{}
	version, raw, err := s.states.Get(ctx, charID, key)
	if err != nil {
		return 0, saved, fmt.Errorf("load %s: %w", key, err)
	}
	if len(raw) > 0 {
		if err := json.Unmarshal(raw, &saved); err != nil {
			return 0, saved, fmt.Errorf("read %s: %w", key, err)
		}
	}
	if today := s.now().In(models.GameTimezone).Format(dayLayout); saved.Day != today {
		saved = record[T]{Day: today}
	}
	return version, saved, nil
}

func read[T any](ctx context.Context, s *Service, charID int64, key string) (T, error) {
	_, saved, err := load[T](ctx, s, charID, key)
	return saved.Data, err
}

func change[T any](ctx context.Context, s *Service, charID int64, key string, edit func(*T) error) (T, error) {
	version, saved, err := load[T](ctx, s, charID, key)
	if err != nil {
		return saved.Data, err
	}
	if err := edit(&saved.Data); err != nil {
		return saved.Data, err
	}
	raw, err := json.Marshal(saved)
	if err != nil {
		return saved.Data, fmt.Errorf("write %s: %w", key, err)
	}
	ok, err := s.states.Save(ctx, charID, key, version, raw)
	if err != nil {
		return saved.Data, fmt.Errorf("save %s: %w", key, err)
	}
	if !ok {
		return saved.Data, ErrRetry
	}
	return saved.Data, nil
}
