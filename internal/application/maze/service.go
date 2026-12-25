// Open-sourced by BaoLT

// Daily entries, chest level and the saved run of each player. Every change is written with the version
// it was read with, so two requests at once cannot both succeed. A reward is returned only by the call
// that marked it as taken. The refresh price and the chance of each colour step are the ones the client's
// rules print (5 gold; 40, 20, 12 and 6 percent).
package maze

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
	BlessAttack = iota
	BlessDefence
	BlessSpeed
	BlessHealth
	blessings
)

const (
	EntriesPerDay = 1
	FreeRefreshes = 3
	RefreshGold   = 5
	ExtraGold     = 5
	activityKey   = "maze"
	dayLayout     = "2006-01-02"
)

var refreshRates = [MaxChest - 1]int{40, 20, 12, 6}

var (
	ErrLevel     = errors.New("level too low for the maze")
	ErrNoEntries = errors.New("no maze entries left today")
	ErrRunning   = errors.New("a maze run is already open")
	ErrTopChest  = errors.New("chest is already at the top level")
	ErrPrice     = errors.New("the refresh price changed")
	ErrRetry     = errors.New("maze progress changed at the same time")
	ErrNoAward   = errors.New("no maze reward to take")
)

type State struct {
	Day       string `json:"day"`
	Entered   int    `json:"entered"`
	Refreshed int    `json:"refreshed"`
	Chest     int    `json:"chest"`
	Run       *Run   `json:"run"`
	Buffs     []int  `json:"buffs"`
	Quiz      *Quiz  `json:"quiz"`
	Awarded   bool   `json:"awarded"`
}

type Quiz struct {
	Questions []int `json:"questions"`
	Answered  int   `json:"answered"`
	Right     int   `json:"right"`
}

func (s State) EntriesLeft() int { return max(0, EntriesPerDay-s.Entered) }

func (s State) FreeLeft() int { return max(0, FreeRefreshes-s.Refreshed) }

func (s State) RefreshPrice() int {
	if s.FreeLeft() > 0 {
		return 0
	}
	return RefreshGold
}

func (s State) InRun() bool { return s.Run != nil && s.Run.active() == nil }

type Service struct {
	states activity.States
	roll   Roll
	now    func() time.Time
}

func NewService(states activity.States, roll Roll) *Service {
	return &Service{states: states, roll: roll, now: time.Now}
}

func (s *Service) load(ctx context.Context, charID int64) (int, State, error) {
	state := State{}
	version, raw, err := s.states.Get(ctx, charID, activityKey)
	if err != nil {
		return 0, state, fmt.Errorf("load maze: %w", err)
	}
	if len(raw) > 0 {
		if err := json.Unmarshal(raw, &state); err != nil {
			return 0, state, fmt.Errorf("read maze: %w", err)
		}
	}
	if today := s.now().In(models.GameTimezone).Format(dayLayout); state.Day != today {
		state.Day, state.Entered, state.Refreshed = today, 0, 0
	}
	state.Chest = max(state.Chest, 1)
	return version, state, nil
}

func (s *Service) Progress(ctx context.Context, charID int64) (State, error) {
	_, state, err := s.load(ctx, charID)
	return state, err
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
		return state, fmt.Errorf("write maze: %w", err)
	}
	saved, err := s.states.Save(ctx, charID, activityKey, version, raw)
	if err != nil {
		return state, fmt.Errorf("save maze: %w", err)
	}
	if !saved {
		return state, ErrRetry
	}
	return state, nil
}

func (s *Service) changeRun(ctx context.Context, charID int64, edit func(*State) error) (State, error) {
	return s.change(ctx, charID, func(state *State) error {
		if !state.InRun() {
			return ErrNotRunning
		}
		return edit(state)
	})
}

func (s *Service) Refresh(ctx context.Context, charID int64, paid int) (State, error) {
	return s.change(ctx, charID, func(state *State) error {
		switch {
		case state.InRun():
			return ErrRunning
		case state.EntriesLeft() == 0:
			return ErrNoEntries
		case state.Chest >= MaxChest:
			return ErrTopChest
		case state.RefreshPrice() != paid:
			return ErrPrice
		}
		state.Refreshed++
		if s.roll(100) < refreshRates[state.Chest-1] {
			state.Chest++
		}
		return nil
	})
}

func (s *Service) Enter(ctx context.Context, charID int64, level int) (State, error) {
	return s.change(ctx, charID, func(state *State) error {
		switch {
		case level < MinLevel:
			return ErrLevel
		case state.InRun():
			return ErrRunning
		case state.EntriesLeft() == 0:
			return ErrNoEntries
		}
		run := Start(state.Chest)
		state.Entered++
		state.Run, state.Buffs, state.Quiz, state.Awarded = &run, nil, nil, false
		return nil
	})
}

func (s *Service) Step(ctx context.Context, charID int64, cell int) (State, error) {
	return s.changeRun(ctx, charID, func(state *State) error {
		run, err := state.Run.Step(cell, s.roll)
		state.Run = &run
		return err
	})
}

func (s *Service) Confirm(ctx context.Context, charID int64, questions []int) (State, Event, error) {
	event := EventNone
	state, err := s.changeRun(ctx, charID, func(state *State) error {
		run, opened, err := state.Run.Confirm(s.roll)
		event, state.Run = opened, &run
		if opened == EventBlessing {
			state.Buffs = append(state.Buffs, s.roll(blessings))
		}
		if opened == EventQuiz && state.Quiz == nil {
			state.Quiz = &Quiz{Questions: questions}
		}
		return err
	})
	return state, event, err
}

func (s *Service) Skip(ctx context.Context, charID int64) (State, error) {
	return s.changeRun(ctx, charID, func(state *State) error {
		run, err := state.Run.Skip()
		state.Run, state.Quiz = &run, nil
		return err
	})
}

func (s *Service) FinishBattle(ctx context.Context, charID int64) (State, error) {
	return s.changeRun(ctx, charID, func(state *State) error {
		if !state.Run.Pending.IsBattle() {
			return ErrNoEvent
		}
		run, err := state.Run.Resolve()
		state.Run = &run
		return err
	})
}

func (s *Service) Answer(ctx context.Context, charID int64, right bool) (State, *Quiz, error) {
	var done *Quiz
	state, err := s.changeRun(ctx, charID, func(state *State) error {
		if state.Run.Pending != EventQuiz || state.Quiz == nil {
			return ErrNoEvent
		}
		state.Quiz.Answered++
		if right {
			state.Quiz.Right++
		}
		if state.Quiz.Answered < len(state.Quiz.Questions) {
			return nil
		}
		done = state.Quiz
		run, err := state.Run.Resolve()
		state.Run, state.Quiz = &run, nil
		return err
	})
	if err != nil {
		return state, nil, err
	}
	return state, done, nil
}

func (s *Service) Heal(ctx context.Context, charID int64) (State, error) {
	return s.changeRun(ctx, charID, func(state *State) error {
		run, err := state.Run.Heal()
		state.Run = &run
		return err
	})
}

func (s *Service) AddExtra(ctx context.Context, charID int64, skips, heals int) (State, error) {
	return s.changeRun(ctx, charID, func(state *State) error {
		state.Run.Skips += skips
		state.Run.Heals += heals
		return nil
	})
}

func (s *Service) Leave(ctx context.Context, charID int64) (State, error) {
	return s.changeRun(ctx, charID, func(state *State) error {
		state.Run.Failed = true
		state.Run.Pending, state.Quiz = EventNone, nil
		return nil
	})
}

func (s *Service) TakeAward(ctx context.Context, charID int64) (Award, State, error) {
	award := Award{}
	state, err := s.change(ctx, charID, func(state *State) error {
		if state.Run == nil || !state.Run.Finished || state.Awarded {
			return ErrNoAward
		}
		state.Awarded = true
		award = AwardFor(state.Run.Chest)
		state.Chest = 1
		return nil
	})
	if err != nil {
		return Award{}, state, err
	}
	return award, state, nil
}
