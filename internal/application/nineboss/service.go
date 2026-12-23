// Open-sourced by BaoLT

// Nine floors of bosses (activity 13): floors open one after another, attacks are not limited, one award a
// day. The free award follows the highest floor beaten today, the paid one the highest floor ever beaten.
// An award is marked as taken before anything is given.
package nineboss

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"time"

	"mcgame-server/internal/domain/activity"
)

const (
	MinLevel  = 130
	Floors    = 9
	PaidGold  = 20
	stateKey  = "nine_boss"
	dayFormat = "2006-01-02"
)

var (
	ErrLevel   = errors.New("level too low for the nine bosses")
	ErrClosed  = errors.New("nine boss floor not open")
	ErrTaken   = errors.New("nine boss award already taken today")
	ErrNothing = errors.New("no nine boss floor beaten")
	ErrRetry   = errors.New("nine boss progress changed at the same time")
)

type State struct {
	Top    int    `json:"top"`
	Day    string `json:"day"`
	Beaten []int  `json:"beaten"`
	Taken  bool   `json:"taken"`
}

type Service struct {
	states activity.States
	now    func() time.Time
}

func NewService(states activity.States) *Service {
	return &Service{states: states, now: time.Now}
}

func (s *Service) change(ctx context.Context, charID int64, edit func(*State) error) (State, error) {
	state := State{}
	version, raw, err := s.states.Get(ctx, charID, stateKey)
	if err != nil {
		return state, fmt.Errorf("load nine bosses: %w", err)
	}
	if len(raw) > 0 {
		if err := json.Unmarshal(raw, &state); err != nil {
			return state, fmt.Errorf("read nine bosses: %w", err)
		}
	}
	if today := s.now().Format(dayFormat); state.Day != today {
		state = State{Top: state.Top, Day: today}
	}
	if edit == nil {
		return state, nil
	}
	if err := edit(&state); err != nil {
		return state, err
	}
	text, err := json.Marshal(state)
	if err != nil {
		return state, fmt.Errorf("write nine bosses: %w", err)
	}
	saved, err := s.states.Save(ctx, charID, stateKey, version, text)
	if err != nil {
		return state, fmt.Errorf("save nine bosses: %w", err)
	}
	if !saved {
		return state, ErrRetry
	}
	return state, nil
}

func (s *Service) View(ctx context.Context, charID int64) (State, error) {
	return s.change(ctx, charID, nil)
}

func (s *Service) CanAttack(ctx context.Context, charID int64, level, floor int) error {
	if level < MinLevel {
		return ErrLevel
	}
	state, err := s.View(ctx, charID)
	if err != nil {
		return err
	}
	if floor < 1 || floor > min(Floors, state.Top+1) {
		return ErrClosed
	}
	return nil
}

func (s *Service) Beaten(ctx context.Context, charID int64, floor int) (first bool, err error) {
	_, err = s.change(ctx, charID, func(state *State) error {
		first = floor > state.Top
		state.Top = max(state.Top, floor)
		if !slices.Contains(state.Beaten, floor) {
			state.Beaten = append(state.Beaten, floor)
		}
		return nil
	})
	return first && err == nil, err
}

func (s *Service) Take(ctx context.Context, charID int64, paid bool) (floor int, state State, err error) {
	state, err = s.change(ctx, charID, func(state *State) error {
		if state.Taken {
			return ErrTaken
		}
		if paid {
			floor = state.Top
		} else if len(state.Beaten) > 0 {
			floor = slices.Max(state.Beaten)
		}
		if floor == 0 {
			return ErrNothing
		}
		state.Taken = true
		return nil
	})
	return floor, state, err
}
