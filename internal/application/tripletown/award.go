// Open-sourced by BaoLT

// Awards of the last event, saved per player. The first five teams get their bag and a team with twenty
// points or more gets the bag for taking part. The award is marked as taken before it is given.
package tripletown

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"

	"mcgame-server/internal/domain/activity"
)

const (
	stateKey  = "triple_town"
	joinScore = 20
	joinBag   = 5113
	saveTries = 3
)

var (
	placeBags  = []int{5108, 5109, 5110, 5111, 5112}
	ErrNoAward = errors.New("no award to take")
	ErrRetry   = errors.New("award changed at the same time")
)

type Result struct {
	Day   string `json:"day"`
	Rank  int    `json:"rank"`
	Score int    `json:"score"`
	Taken bool   `json:"taken"`
}

func (r Result) Bag() int {
	switch {
	case r.Score > 0 && r.Rank >= 1 && r.Rank <= len(placeBags):
		return placeBags[r.Rank-1]
	case r.Score >= joinScore:
		return joinBag
	default:
		return 0
	}
}

type Awards struct {
	states activity.States
}

func NewAwards(states activity.States) *Awards { return &Awards{states: states} }

func (a *Awards) edit(ctx context.Context, playerID int64, edit func(Result) (Result, error)) (Result, error) {
	for range saveTries {
		version, raw, err := a.states.Get(ctx, playerID, stateKey)
		if err != nil {
			return Result{}, fmt.Errorf("load the elimination award: %w", err)
		}
		result := Result{}
		if len(raw) > 0 {
			if err := json.Unmarshal(raw, &result); err != nil {
				return Result{}, fmt.Errorf("read the elimination award: %w", err)
			}
		}
		if result, err = edit(result); err != nil {
			return Result{}, err
		}
		body, err := json.Marshal(result)
		if err != nil {
			return Result{}, fmt.Errorf("write the elimination award: %w", err)
		}
		saved, err := a.states.Save(ctx, playerID, stateKey, version, body)
		if err != nil {
			return Result{}, fmt.Errorf("save the elimination award: %w", err)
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

func (a *Awards) Take(ctx context.Context, playerID int64, day string) (Result, error) {
	return a.edit(ctx, playerID, func(result Result) (Result, error) {
		if result.Day != day || result.Taken || result.Bag() == 0 {
			return result, ErrNoAward
		}
		result.Taken = true
		return result, nil
	})
}

func (a *Awards) GiveBack(ctx context.Context, playerID int64, day string) error {
	_, err := a.edit(ctx, playerID, func(result Result) (Result, error) {
		if result.Day != day || !result.Taken {
			return result, ErrNoAward
		}
		result.Taken = false
		return result, nil
	})
	return err
}
