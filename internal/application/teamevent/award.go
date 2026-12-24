// Open-sourced by BaoLT

// What the weekly team events share: the result of the last event day is saved per player and event, and
// counts each bag as given before the event gives it.
package teamevent

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"

	"mcgame-server/internal/domain/activity"
)

const (
	TeamSize  = 2
	MaxTeam   = 5
	saveTries = 3
)

var (
	ErrNoAward = errors.New("no award to take")
	ErrRetry   = errors.New("award changed at the same time")
)

type Player struct {
	ID   int64
	Name string
}

type Result struct {
	Day   string `json:"day"`
	Rank  int    `json:"rank"`
	Score int    `json:"score"`
	Given int    `json:"given"`
}

type Awards struct {
	states activity.States
	key    string
	bags   func(Result) []int
}

func NewAwards(states activity.States, key string, bags func(Result) []int) *Awards {
	return &Awards{states: states, key: key, bags: bags}
}

func (a *Awards) edit(ctx context.Context, playerID int64, edit func(Result) (Result, error)) (Result, error) {
	for range saveTries {
		version, raw, err := a.states.Get(ctx, playerID, a.key)
		if err != nil {
			return Result{}, fmt.Errorf("load the team event award: %w", err)
		}
		result := Result{}
		if len(raw) > 0 {
			if err := json.Unmarshal(raw, &result); err != nil {
				return Result{}, fmt.Errorf("read the team event award: %w", err)
			}
		}
		if result, err = edit(result); err != nil {
			return Result{}, err
		}
		body, err := json.Marshal(result)
		if err != nil {
			return Result{}, fmt.Errorf("write the team event award: %w", err)
		}
		saved, err := a.states.Save(ctx, playerID, a.key, version, body)
		if err != nil {
			return Result{}, fmt.Errorf("save the team event award: %w", err)
		}
		if saved {
			return result, nil
		}
	}
	return Result{}, ErrRetry
}

func (a *Awards) Put(ctx context.Context, playerID int64, day string, rank, score int) error {
	_, err := a.edit(ctx, playerID, func(old Result) (Result, error) {
		if old.Day == day {
			return old, nil
		}
		return Result{Day: day, Rank: rank, Score: score}, nil
	})
	return err
}

func (a *Awards) Take(ctx context.Context, playerID int64, day string) (bag int, err error) {
	_, err = a.edit(ctx, playerID, func(result Result) (Result, error) {
		bags := a.bags(result)
		if result.Day != day || result.Given >= len(bags) {
			return result, ErrNoAward
		}
		bag = bags[result.Given]
		result.Given++
		return result, nil
	})
	return bag, err
}

func (a *Awards) GiveBack(ctx context.Context, playerID int64, day string) error {
	_, err := a.edit(ctx, playerID, func(result Result) (Result, error) {
		if result.Day != day || result.Given == 0 {
			return result, ErrNoAward
		}
		result.Given--
		return result, nil
	})
	return err
}
