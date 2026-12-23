// Open-sourced by BaoLT

// Gem contest: the alchemist rules on a board of nine by nine. Thirty moves a round, twenty rounds a day,
// the first one free; eight more moves can be bought once a round. Stars at 800, 1100 and 1380 points pay
// 240, 480 and 780 event points. A gem is worth five points, a guess that puts the stars within reach.
package minigame

import (
	"context"
	"slices"
)

const (
	contestKey       = "gem_contest"
	contestMoves     = 30
	contestExtra     = 8
	contestRounds    = 20
	ContestRoundGold = 100
	ContestExtraGold = 100
)

var (
	contestField = gemField{columns: 9, rows: 18, hidden: 9, worth: 5}
	contestStars = []struct{ points, award int }{{1380, 780}, {1100, 480}, {800, 240}}
)

type Contest struct {
	Rounds int   `json:"rounds"`
	Board  []Gem `json:"board"`
	Left   int   `json:"left"`
	Points int   `json:"points"`
	Bought bool  `json:"bought"`
}

func (c Contest) Playing() bool { return len(c.Board) > 0 }

func (c Contest) RoundGold() int {
	if c.Rounds == 0 {
		return 0
	}
	return ContestRoundGold
}

func (c Contest) MustEnd() bool { return c.Left <= 0 && c.Bought }

func (c Contest) Award() int {
	for _, star := range contestStars {
		if c.Points >= star.points {
			return star.award
		}
	}
	return 0
}

func (s *Service) Contest(ctx context.Context, charID int64) (Contest, error) {
	return read[Contest](ctx, s, charID, contestKey)
}

func (s *Service) StartContest(ctx context.Context, charID int64, gold int) (Contest, error) {
	return change(ctx, s, charID, contestKey, func(c *Contest) error {
		switch {
		case c.Playing():
			return ErrUnclaimed
		case c.Rounds >= contestRounds:
			return ErrNoPlays
		case c.RoundGold() != gold:
			return ErrPrice
		}
		*c = Contest{Rounds: c.Rounds + 1, Board: s.newGems(contestField), Left: contestMoves}
		return nil
	})
}

func (s *Service) playContest(ctx context.Context, charID int64, edit func(*Contest) error) (Contest, error) {
	return change(ctx, s, charID, contestKey, func(c *Contest) error {
		if !c.Playing() {
			return ErrFinished
		}
		return edit(c)
	})
}

func (s *Service) SwapContest(ctx context.Context, charID int64, a, b int) (Contest, []GemStep, error) {
	var steps []GemStep
	contest, err := s.playContest(ctx, charID, func(c *Contest) error {
		if c.Left <= 0 {
			return ErrNoPlays
		}
		board, moved, points, err := s.swapOn(contestField, c.Board, a, b, c.Points)
		if err != nil {
			return err
		}
		c.Board, c.Points, steps = board, points, moved
		c.Left--
		return nil
	})
	return contest, steps, err
}

func (s *Service) MixContest(ctx context.Context, charID int64) (Contest, error) {
	return s.playContest(ctx, charID, func(c *Contest) error {
		if c.Left <= 0 {
			return ErrNoPlays
		}
		c.Left--
		c.Board = s.newGems(contestField)
		return nil
	})
}

func (s *Service) ExtendContest(ctx context.Context, charID int64) (Contest, error) {
	return s.playContest(ctx, charID, func(c *Contest) error {
		if c.Bought {
			return ErrTopPlays
		}
		c.Bought = true
		c.Left += contestExtra
		return nil
	})
}

func (s *Service) EndContest(ctx context.Context, charID int64) (Contest, error) {
	var ended Contest
	_, err := s.playContest(ctx, charID, func(c *Contest) error {
		ended = *c
		ended.Board = slices.Clone(c.Board)
		*c = Contest{Rounds: c.Rounds}
		return nil
	})
	return ended, err
}
