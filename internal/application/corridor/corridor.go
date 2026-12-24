// Open-sourced by BaoLT

// Endless Corridor ("Hành Lang Vô Tận"): eleven floors beaten in order over eight rooms, so floor nine is
// fought in the first room again. A group fights the floor after the lowest one any of its members has
// beaten. The first win on a floor owes a bag, and the highest beaten floor pays one bag a day. Bags are
// marked as taken before the caller gives them; Return puts back one that could not be given.
// The floors, the bags and the monsters tagged HLVT are in the game data; which monsters stand on which
// floor (ordered by the strength they have in the data), their level and the five daily bags of the first eight floors are estimates.
package corridor

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"time"

	"mcgame-server/internal/domain/activity"
	"mcgame-server/internal/gamedata/models"
)

const (
	MinLevel  = 80
	Rooms     = 8
	FirstRoom = 79
	stateKey  = "endless_corridor"
	dayFormat = "2006-01-02"
	levelStep = 8
)

var (
	ErrRetry   = errors.New("endless corridor changed at the same time")
	ErrNothing = errors.New("no endless corridor bag to take")
	ErrTaken   = errors.New("daily endless corridor bag already taken")
	ErrLocked  = errors.New("endless corridor floor not open yet")
	ErrFloor   = errors.New("not the next endless corridor floor")
)

type Floor struct {
	Level     int
	Boss      []int
	Creatures []int
	FirstBag  int
	DailyBag  int
}

var floors = []Floor{
	{Boss: []int{2210}, Creatures: []int{2211, 2212}, FirstBag: 4926, DailyBag: 4934},
	{Boss: []int{2243}, Creatures: []int{2242, 2244}, FirstBag: 4927, DailyBag: 4934},
	{Boss: []int{2240}, Creatures: []int{2241, 2245}, FirstBag: 4928, DailyBag: 4935},
	{Boss: []int{936}, Creatures: []int{2244, 2245}, FirstBag: 4929, DailyBag: 4935},
	{Boss: []int{2206}, Creatures: []int{2208, 2208}, FirstBag: 4930, DailyBag: 4936},
	{Boss: []int{2203}, Creatures: []int{2206, 2208}, FirstBag: 4931, DailyBag: 4936},
	{Boss: []int{2214}, Creatures: []int{2214}, FirstBag: 4932, DailyBag: 4937},
	{Boss: []int{2189}, Creatures: []int{2186, 2187}, FirstBag: 4933, DailyBag: 4938},
	{Boss: []int{2185}, Creatures: []int{2183, 2184}, FirstBag: 5998, DailyBag: 5999},
	{Boss: []int{2182}, Creatures: []int{2184, 2191}, FirstBag: 6000, DailyBag: 6001},
	{Boss: []int{2192}, Creatures: []int{2193, 2194, 2195}, FirstBag: 6283, DailyBag: 6282},
}

func Floors() int { return len(floors) }

func FloorOf(number int) Floor {
	number = min(max(number, 1), len(floors))
	floor := floors[number-1]
	floor.Level = MinLevel + (number-1)*levelStep
	return floor
}

func NextFloor(climbed int) int { return min(climbed+1, len(floors)) }

func MapOf(floor int) int { return FirstRoom + (max(floor, 1)-1)%Rooms }

func IsRoom(mapID int) bool { return mapID >= FirstRoom && mapID < FirstRoom+Rooms }

func Following(mapID, climbed int) (int, error) {
	next := FirstRoom + (mapID-FirstRoom+1)%Rooms
	if !IsRoom(mapID) || FirstRoom+climbed < next && climbed < Rooms {
		return 0, ErrLocked
	}
	return next, nil
}

type State struct {
	Climbed int
	Owed    []int
	Day     string
}

type Service struct {
	states activity.States
	now    func() time.Time
}

func NewService(states activity.States) *Service {
	return &Service{states: states, now: time.Now}
}

func (s *Service) View(ctx context.Context, charID int64) (State, error) {
	_, state, err := s.load(ctx, charID)
	return state, err
}

func (s *Service) load(ctx context.Context, charID int64) (int, State, error) {
	state := State{}
	version, raw, err := s.states.Get(ctx, charID, stateKey)
	if err != nil {
		return 0, state, fmt.Errorf("load the endless corridor: %w", err)
	}
	if len(raw) > 0 {
		if err := json.Unmarshal(raw, &state); err != nil {
			return 0, state, fmt.Errorf("read the endless corridor: %w", err)
		}
	}
	return version, state, nil
}

func (s *Service) change(ctx context.Context, charID int64, edit func(State) (State, error)) error {
	version, state, err := s.load(ctx, charID)
	if err != nil {
		return err
	}
	if state, err = edit(state); err != nil {
		return err
	}
	text, err := json.Marshal(state)
	if err != nil {
		return fmt.Errorf("write the endless corridor: %w", err)
	}
	saved, err := s.states.Save(ctx, charID, stateKey, version, text)
	if err != nil {
		return fmt.Errorf("save the endless corridor: %w", err)
	}
	if !saved {
		return ErrRetry
	}
	return nil
}

func (s *Service) Beaten(ctx context.Context, charID int64, floor int) error {
	return s.change(ctx, charID, func(state State) (State, error) {
		if floor != state.Climbed+1 || floor > len(floors) {
			return state, ErrFloor
		}
		state.Climbed = floor
		state.Owed = append(slices.Clone(state.Owed), FloorOf(floor).FirstBag)
		return state, nil
	})
}

func (s *Service) TakeOwed(ctx context.Context, charID int64) (bag int, err error) {
	err = s.change(ctx, charID, func(state State) (State, error) {
		if len(state.Owed) == 0 {
			return state, ErrNothing
		}
		bag, state.Owed = state.Owed[0], slices.Clone(state.Owed[1:])
		return state, nil
	})
	return bag, err
}

func (s *Service) TakeDaily(ctx context.Context, charID int64) (bag int, err error) {
	err = s.change(ctx, charID, func(state State) (State, error) {
		today := s.now().In(models.GameTimezone).Format(dayFormat)
		switch {
		case state.Climbed == 0:
			return state, ErrNothing
		case state.Day == today:
			return state, ErrTaken
		}
		bag, state.Day = FloorOf(state.Climbed).DailyBag, today
		return state, nil
	})
	return bag, err
}

func (s *Service) Return(ctx context.Context, charID int64, bag int) error {
	return s.change(ctx, charID, func(state State) (State, error) {
		state.Owed = append(slices.Clone(state.Owed), bag)
		return state, nil
	})
}
