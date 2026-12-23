// Open-sourced by BaoLT

// Phantom tower and its training rooms (activity 81). The tower has 400 floors, climbed one by one from
// level 60; the climb can start again once a week, while the highest floor ever beaten keeps the training
// tier. Training pays one share every ten minutes: up to nine hours in the public room, up to six in one
// of the five advanced seats. Shares stop growing when the rooms close at three in the morning.
// Shares are marked as taken before the caller gives anything.
package tower

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"mcgame-server/internal/domain/activity"
	"mcgame-server/internal/gamedata/models"
)

const (
	MinLevel      = 60
	Floors        = 400
	ResetGold     = 999
	HonorPerLevel = 2
	FloorsPerTier = 100
	topTier       = 4
	shareTime     = 10 * time.Minute
	publicTime    = 9 * time.Hour
	advancedTime  = 6 * time.Hour
	closeHour     = 3
	openHour      = 8
	stateKey      = "phantom_tower"
	dayFormat     = "2006-01-02"
)

var (
	ErrLevel    = errors.New("level too low for the phantom tower")
	ErrTop      = errors.New("last tower floor already beaten")
	ErrReset    = errors.New("tower already started again this week")
	ErrClosed   = errors.New("training rooms closed")
	ErrNoFloor  = errors.New("no tower floor beaten")
	ErrBusy     = errors.New("training running or award not taken")
	ErrUsed     = errors.New("advanced training already used today")
	ErrTraining = errors.New("no training to end")
	ErrNothing  = errors.New("no training award to take")
	ErrRetry    = errors.New("tower progress changed at the same time")
)

type State struct {
	Top       int       `json:"top"`
	Climbed   int       `json:"climbed"`
	ResetWeek string    `json:"reset_week"`
	Advanced  bool      `json:"advanced"`
	Start     time.Time `json:"start"`
	Used      string    `json:"used"`
	Shares    int       `json:"shares"`
	SharesAdv bool      `json:"shares_advanced"`
}

type Award struct {
	Shares   int
	Tier     int
	Advanced bool
}

func (s State) Training() bool { return !s.Start.IsZero() }

func (s State) Tier() int { return min(topTier, s.Top/FloorsPerTier) }

func (s State) Next() int { return min(Floors, s.Climbed+1) }

func (s State) Ready(now time.Time) bool {
	return s.Shares > 0 || (s.Training() && !s.Advanced && s.earned(now) > 0)
}

func (s State) AdvancedLeft(now time.Time) int {
	if s.Used == now.In(models.GameTimezone).Format(dayFormat) {
		return 0
	}
	return 1
}

func (s State) end() time.Time {
	limit := publicTime
	if s.Advanced {
		limit = advancedTime
	}
	start := s.Start.In(models.GameTimezone)
	closing := time.Date(start.Year(), start.Month(), start.Day(), closeHour, 0, 0, 0, models.GameTimezone)
	if !closing.After(start) {
		closing = closing.AddDate(0, 0, 1)
	}
	if end := start.Add(limit); end.Before(closing) {
		return end
	}
	return closing
}

func (s State) earned(now time.Time) int {
	if end := s.end(); now.After(end) {
		now = end
	}
	return max(0, int(now.Sub(s.Start)/shareTime))
}

func (s State) settled(now time.Time) State {
	if s.Training() && !now.Before(s.end()) {
		return s.stopped(now)
	}
	return s
}

func (s State) stopped(now time.Time) State {
	s.Shares, s.SharesAdv = s.earned(now), s.Advanced
	s.Start, s.Advanced = time.Time{}, false
	return s
}

func Open(now time.Time) bool {
	hour := now.In(models.GameTimezone).Hour()
	return hour < closeHour || hour >= openHour
}

func week(now time.Time) string {
	year, number := now.In(models.GameTimezone).ISOWeek()
	return fmt.Sprintf("%d-%d", year, number)
}

type Service struct {
	states activity.States
	now    func() time.Time
}

func NewService(states activity.States) *Service {
	return &Service{states: states, now: time.Now}
}

func (s *Service) Now() time.Time { return s.now() }

func (s *Service) change(ctx context.Context, charID int64, edit func(*State) error) (State, error) {
	state := State{}
	version, raw, err := s.states.Get(ctx, charID, stateKey)
	if err != nil {
		return state, fmt.Errorf("load the tower: %w", err)
	}
	if len(raw) > 0 {
		if err := json.Unmarshal(raw, &state); err != nil {
			return state, fmt.Errorf("read the tower: %w", err)
		}
	}
	state = state.settled(s.now())
	if edit == nil {
		return state, nil
	}
	if err := edit(&state); err != nil {
		return state, err
	}
	text, err := json.Marshal(state)
	if err != nil {
		return state, fmt.Errorf("write the tower: %w", err)
	}
	saved, err := s.states.Save(ctx, charID, stateKey, version, text)
	if err != nil {
		return state, fmt.Errorf("save the tower: %w", err)
	}
	if !saved {
		return state, ErrRetry
	}
	return state, nil
}

func (s *Service) View(ctx context.Context, charID int64) (State, error) {
	return s.change(ctx, charID, nil)
}

func (s *Service) Challenge(ctx context.Context, charID int64, level int) (int, error) {
	if level < MinLevel {
		return 0, ErrLevel
	}
	state, err := s.View(ctx, charID)
	if err != nil {
		return 0, err
	}
	if state.Climbed >= Floors {
		return 0, ErrTop
	}
	return state.Next(), nil
}

func (s *Service) Beaten(ctx context.Context, charID int64, floor int) (State, error) {
	return s.change(ctx, charID, func(state *State) error {
		if floor != state.Next() {
			return ErrRetry
		}
		state.Climbed = floor
		state.Top = max(state.Top, floor)
		return nil
	})
}

func (s *Service) Restart(ctx context.Context, charID int64) (State, error) {
	return s.change(ctx, charID, func(state *State) error {
		current := week(s.now())
		switch {
		case state.Climbed == 0:
			return ErrNoFloor
		case state.Training() || state.Shares > 0:
			return ErrBusy
		case state.ResetWeek == current:
			return ErrReset
		}
		state.Climbed, state.ResetWeek = 0, current
		return nil
	})
}

func (s *Service) Train(ctx context.Context, charID int64, advanced bool) (State, error) {
	return s.change(ctx, charID, func(state *State) error {
		now := s.now()
		switch {
		case !Open(now):
			return ErrClosed
		case state.Top == 0:
			return ErrNoFloor
		case state.Training() || state.Shares > 0:
			return ErrBusy
		case advanced && state.AdvancedLeft(now) == 0:
			return ErrUsed
		}
		state.Start, state.Advanced = now, advanced
		if advanced {
			state.Used = now.In(models.GameTimezone).Format(dayFormat)
		}
		return nil
	})
}

func (s *Service) Cancel(ctx context.Context, charID int64) (State, error) {
	return s.change(ctx, charID, func(state *State) error {
		if !state.Training() || state.Advanced {
			return ErrTraining
		}
		state.Start = time.Time{}
		return nil
	})
}

func (s *Service) Evict(ctx context.Context, charID int64) (State, error) {
	return s.change(ctx, charID, func(state *State) error {
		if !state.Training() || !state.Advanced {
			return ErrTraining
		}
		*state = state.stopped(s.now())
		return nil
	})
}

func (s *Service) Take(ctx context.Context, charID int64) (Award, State, error) {
	award := Award{}
	state, err := s.change(ctx, charID, func(state *State) error {
		if !state.Ready(s.now()) {
			return ErrNothing
		}
		if state.Training() {
			*state = state.stopped(s.now())
		}
		award = Award{Shares: state.Shares, Tier: state.Tier(), Advanced: state.SharesAdv}
		state.Shares, state.SharesAdv = 0, false
		return nil
	})
	return award, state, err
}
