// Open-sourced by BaoLT

// Progress of the trial floors: five tries a day from level 130, floors open one after another, one
// first-pass reward per floor and one weekly reward for the highest floor passed this week.
// The week is written the way the client writes it: month from 0, day and weekday of Monday.
// A reward is marked as taken before the items are given, so it can never be paid twice.
package trials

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
	MinLevel    = 130
	TriesPerDay = 5
	activityKey = "trials"
	dayLayout   = "2006-01-02"
)

var (
	ErrFloorClosed = errors.New("trial floor not open")
	ErrLevelTooLow = errors.New("level too low for the trials")
	ErrNoTriesLeft = errors.New("no trial tries left today")
	ErrNoReward    = errors.New("no trial reward to take")
	ErrRetry       = errors.New("trial progress changed at the same time")
)

type State struct {
	Day        string         `json:"day"`
	Used       int            `json:"used"`
	PassedWeek map[int]string `json:"passedWeek"`
	Score      map[int]int    `json:"score"`
	FirstTaken map[int]bool   `json:"firstTaken"`
	WeekTaken  string         `json:"weekTaken"`
}

type Service struct {
	states activity.States
	now    func() time.Time
}

func NewService(states activity.States) *Service {
	return &Service{states: states, now: time.Now}
}

func week(now time.Time) string {
	monday := now.In(models.GameTimezone)
	monday = monday.AddDate(0, 0, -((int(monday.Weekday()) + 6) % 7))
	return fmt.Sprintf("%d|%d|%d", int(monday.Month())-1, monday.Day(), int(monday.Weekday()))
}

func (s *Service) load(ctx context.Context, charID int64) (int, State, error) {
	state := State{}
	version, raw, err := s.states.Get(ctx, charID, activityKey)
	if err != nil {
		return 0, state, fmt.Errorf("load trials: %w", err)
	}
	if len(raw) > 0 {
		if err := json.Unmarshal(raw, &state); err != nil {
			return 0, state, fmt.Errorf("read trials: %w", err)
		}
	}
	if state.PassedWeek == nil {
		state.PassedWeek = map[int]string{}
	}
	if state.Score == nil {
		state.Score = map[int]int{}
	}
	if state.FirstTaken == nil {
		state.FirstTaken = map[int]bool{}
	}
	if today := s.now().In(models.GameTimezone).Format(dayLayout); state.Day != today {
		state.Day, state.Used = today, 0
	}
	return version, state, nil
}

func (s *Service) change(ctx context.Context, charID int64, edit func(*State) error) (State, error) {
	version, state, err := s.load(ctx, charID)
	if err != nil {
		return state, err
	}
	if err := edit(&state); err != nil {
		return state, err
	}
	raw, err := json.Marshal(state)
	if err != nil {
		return state, fmt.Errorf("write trials: %w", err)
	}
	saved, err := s.states.Save(ctx, charID, activityKey, version, raw)
	if err != nil {
		return state, fmt.Errorf("save trials: %w", err)
	}
	if !saved {
		return state, ErrRetry
	}
	return state, nil
}

func (s *Service) Progress(ctx context.Context, charID int64) (State, error) {
	_, state, err := s.load(ctx, charID)
	return state, err
}

func (state State) open(floor int) bool {
	return floor == 1 || state.PassedWeek[floor] != "" || state.PassedWeek[floor-1] != ""
}

func (s *Service) Start(ctx context.Context, charID int64, level, number int) (Floor, State, error) {
	floor, ok := FloorAt(number)
	if !ok {
		return Floor{}, State{}, ErrFloorClosed
	}
	if level < MinLevel {
		return Floor{}, State{}, ErrLevelTooLow
	}
	state, err := s.change(ctx, charID, func(state *State) error {
		if !state.open(number) {
			return ErrFloorClosed
		}
		if state.Used >= TriesPerDay {
			return ErrNoTriesLeft
		}
		state.Used++
		return nil
	})
	return floor, state, err
}

func (s *Service) Passed(ctx context.Context, charID int64, number, score int) (State, error) {
	return s.change(ctx, charID, func(state *State) error {
		state.PassedWeek[number] = week(s.now())
		state.Score[number] = max(state.Score[number], score)
		return nil
	})
}

func (s *Service) TakeFirst(ctx context.Context, charID int64, number int) ([]Reward, State, error) {
	if _, ok := FloorAt(number); !ok {
		return nil, State{}, ErrNoReward
	}
	state, err := s.change(ctx, charID, func(state *State) error {
		if state.PassedWeek[number] == "" || state.FirstTaken[number] {
			return ErrNoReward
		}
		state.FirstTaken[number] = true
		return nil
	})
	return rewardsAt(firstRewards, number), state, err
}

func (s *Service) TakeWeekly(ctx context.Context, charID int64) ([]Reward, State, error) {
	var rewards []Reward
	state, err := s.change(ctx, charID, func(state *State) error {
		current := week(s.now())
		if state.WeekTaken == current {
			return ErrNoReward
		}
		for number := FloorCount; number >= 1; number-- {
			if state.PassedWeek[number] == current {
				rewards = rewardsAt(weeklyRewards, number)
				state.WeekTaken = current
				return nil
			}
		}
		return ErrNoReward
	})
	return rewards, state, err
}
