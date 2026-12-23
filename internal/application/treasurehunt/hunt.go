// Open-sourced by BaoLT

// Secret Realm board: a walk of 103 cells by dice. What stands on a cell comes from the client's own map
// table. A cell pays once a walk; traps and springs stay. Traps hold for five minutes, a lost fight for two.
package treasurehunt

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
	LastCell    = 103
	firstCell   = 1
	dieSides    = 6
	Plain       = 1
	Lucky       = 2
	freePlain   = 10
	freeLucky   = 2
	DailyBuys   = 50
	PlainGold   = 20
	LuckyGold   = 50
	CellScore   = 10
	trapHold    = 5 * time.Minute
	woundHold   = 2 * time.Minute
	autoPause   = 2 * time.Minute
	autoSlack   = 5 * time.Second
	throwReach  = 12
	rescueGold  = 5
	HurryGold   = 5
	stateKey    = "treasure_hunt"
	dayFormat   = "2006-01-02"
	WoundEffect = 1
	noneEffect  = 0
)

const (
	KindNothing   = 3
	KindSmall     = 4
	KindMiddle    = 5
	KindLarge     = 6
	KindFight     = 7
	KindElite     = 8
	KindPortal    = 9
	KindSilver    = 10
	KindGame      = 11
	KindExp       = 12
	KindSpring    = 13
	KindFirstTrap = 14
	KindLastTrap  = 17
)

var (
	ErrRetry  = errors.New("treasure hunt changed at the same time")
	ErrStuck  = errors.New("treasure hunt walker is held")
	ErrFree   = errors.New("treasure hunt walker is not held")
	ErrMoving = errors.New("treasure hunt walker is still moving")
	ErrDice   = errors.New("no treasure hunt dice left")
	ErrLimit  = errors.New("treasure hunt dice limit reached")
	ErrChoice = errors.New("invalid treasure hunt choice")
	ErrAuto   = errors.New("treasure hunt is on automatic")
	ErrEarly  = errors.New("automatic treasure hunt step is not due")
)

var stayingCells = []int{14, 34, 49, 57, 64, 90}

type State struct {
	Cell    int     `json:"cell"`
	Moving  bool    `json:"moving"`
	Day     string  `json:"day"`
	Plain   int     `json:"plain"`
	Lucky   int     `json:"lucky"`
	Bought  int     `json:"bought"`
	Quiet   [2]bool `json:"quiet"`
	Gone    []int   `json:"gone"`
	Effect  int     `json:"effect"`
	Until   int64   `json:"until"`
	Started int64   `json:"started"`
	Auto    int     `json:"auto"`
	NextAt  int64   `json:"nextAt"`
}

type Stop struct {
	Kind    int
	Cell    int
	Seconds int64
	Auto    bool
	Ended   bool
}

type CellKind func(cell int) int

type Service struct {
	states activity.States
	kind   CellKind
	roll   func(n int) int
	now    func() time.Time
}

func NewService(states activity.States, kind CellKind, roll func(n int) int) *Service {
	return &Service{states: states, kind: kind, roll: roll, now: time.Now}
}

func (s *Service) change(ctx context.Context, charID int64, edit func(*State) error) (State, error) {
	state := State{}
	version, raw, err := s.states.Get(ctx, charID, stateKey)
	if err != nil {
		return state, fmt.Errorf("load treasure hunt: %w", err)
	}
	if len(raw) > 0 {
		if err := json.Unmarshal(raw, &state); err != nil {
			return state, fmt.Errorf("read treasure hunt: %w", err)
		}
	}
	s.refresh(&state)
	if edit == nil {
		return state, nil
	}
	if err := edit(&state); err != nil {
		return state, err
	}
	text, err := json.Marshal(state)
	if err != nil {
		return state, fmt.Errorf("write treasure hunt: %w", err)
	}
	saved, err := s.states.Save(ctx, charID, stateKey, version, text)
	if err != nil {
		return state, fmt.Errorf("save treasure hunt: %w", err)
	}
	if !saved {
		return state, ErrRetry
	}
	return state, nil
}

func (s *Service) refresh(state *State) {
	now := s.now()
	if state.Cell < firstCell {
		state.Cell = firstCell
	}
	if today := now.Format(dayFormat); state.Day != today {
		state.Day, state.Bought = today, 0
		state.Plain, state.Lucky = max(state.Plain, freePlain), max(state.Lucky, freeLucky)
	}
	if state.Effect != noneEffect && now.UnixMilli() >= state.Until {
		state.Effect, state.Until = noneEffect, 0
	}
}

func (s *Service) View(ctx context.Context, charID int64) (State, error) {
	return s.change(ctx, charID, nil)
}

func (state *State) ready() error {
	switch {
	case state.Auto > 0:
		return ErrAuto
	case state.Effect != noneEffect:
		return ErrStuck
	case state.Moving:
		return ErrMoving
	}
	return nil
}

func (s *Service) walk(state *State, steps int) int {
	steps = min(steps, LastCell-state.Cell)
	if state.Started == 0 {
		state.Started = s.now().Unix()
	}
	state.Cell += steps
	state.Moving = true
	return steps
}

func (s *Service) Roll(ctx context.Context, charID int64) (steps int, err error) {
	_, err = s.change(ctx, charID, func(state *State) error {
		if err := state.ready(); err != nil {
			return err
		}
		if state.Plain < 1 {
			return ErrDice
		}
		state.Plain--
		steps = s.walk(state, 1+s.roll(dieSides))
		return nil
	})
	return steps, err
}

func (s *Service) Choose(ctx context.Context, charID int64, number int) (steps int, err error) {
	_, err = s.change(ctx, charID, func(state *State) error {
		if err := state.ready(); err != nil {
			return err
		}
		if number < 1 || number > dieSides {
			return ErrChoice
		}
		if state.Lucky < 1 {
			return ErrDice
		}
		state.Lucky--
		steps = s.walk(state, number)
		return nil
	})
	return steps, err
}

func (s *Service) Arrive(ctx context.Context, charID int64) (stop Stop, state State, err error) {
	state, err = s.change(ctx, charID, func(state *State) error {
		if !state.Moving {
			return ErrChoice
		}
		state.Moving = false
		stop = Stop{Kind: s.kind(state.Cell), Cell: state.Cell, Auto: state.Auto > 0}
		if stop.Auto {
			state.Auto--
			stop.Ended = state.Auto == 0
		}
		if slices.Contains(state.Gone, state.Cell) || stop.Kind < KindSmall {
			stop.Kind = KindNothing
		}
		if stop.Kind != KindNothing && !slices.Contains(stayingCells, state.Cell) {
			state.Gone = append(state.Gone, state.Cell)
		}
		s.settle(state, &stop)
		return nil
	})
	return stop, state, err
}

func (s *Service) settle(state *State, stop *Stop) {
	switch {
	case state.Cell == LastCell:
		stop.Kind, stop.Seconds = KindLarge, max(1, s.now().Unix()-state.Started)
		state.Cell, state.Gone, state.Started = firstCell, nil, 0
	case stop.Kind == KindPortal:
		state.Cell = s.thrown(state.Cell)
	case stop.Kind == KindSpring:
		state.Cell = firstCell
	case stop.Kind >= KindFirstTrap && stop.Kind <= KindLastTrap:
		s.hold(state, stop.Kind, trapHold)
	}
	stop.Cell = state.Cell
	if state.Auto > 0 {
		state.NextAt = max(s.now().UnixMilli(), state.Until) + autoPause.Milliseconds()
	}
}

func (s *Service) thrown(from int) int {
	cells := []int{}
	for cell := max(firstCell+1, from-throwReach); cell <= min(LastCell-1, from+throwReach); cell++ {
		if cell != from && s.kind(cell) == KindNothing {
			cells = append(cells, cell)
		}
	}
	if len(cells) == 0 {
		return from
	}
	return cells[s.roll(len(cells))]
}

func (s *Service) hold(state *State, effect int, length time.Duration) {
	state.Effect, state.Until = effect, s.now().Add(length).UnixMilli()
}

func (s *Service) Wound(ctx context.Context, charID int64) (State, error) {
	return s.change(ctx, charID, func(state *State) error {
		s.hold(state, WoundEffect, woundHold)
		if state.Auto > 0 {
			state.NextAt = state.Until
		}
		return nil
	})
}

func (s *Service) RescuePrice(state State) int {
	left := time.Duration(state.Until-s.now().UnixMilli()) * time.Millisecond
	return max(1, int((left+time.Minute-1)/time.Minute)) * rescueGold
}

func (s *Service) Release(ctx context.Context, charID int64) (State, error) {
	return s.change(ctx, charID, func(state *State) error {
		if state.Effect == noneEffect {
			return ErrFree
		}
		state.Effect, state.Until = noneEffect, 0
		return nil
	})
}

func (s *Service) Buy(ctx context.Context, charID int64, die, count int) (State, error) {
	return s.change(ctx, charID, func(state *State) error {
		if count < 1 || die < Plain || die > Lucky {
			return ErrChoice
		}
		if count > DailyBuys-state.Bought {
			return ErrLimit
		}
		state.Bought += count
		if die == Plain {
			state.Plain += count
		} else {
			state.Lucky += count
		}
		return nil
	})
}

func (s *Service) SetQuiet(ctx context.Context, charID int64, die int, quiet bool) (State, error) {
	return s.change(ctx, charID, func(state *State) error {
		if die < Plain || die > Lucky {
			return ErrChoice
		}
		state.Quiet[die-1] = quiet
		return nil
	})
}
