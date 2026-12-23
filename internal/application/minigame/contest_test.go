// Open-sourced by BaoLT

// A contest round: the price of rounds, moves, the single extension, and the award at the end.
package minigame

import (
	"context"
	"errors"
	"testing"
)

func TestContest(t *testing.T) {
	ctx, best := context.Background(), 0
	for seed := range uint64(12) {
		s := seeded(seed)
		if _, err := s.StartContest(ctx, 1, ContestRoundGold); !errors.Is(err, ErrPrice) {
			t.Fatalf("first round is free: %v", err)
		}
		if _, err := s.StartContest(ctx, 1, 0); err != nil {
			t.Fatal(err)
		}
		if _, err := s.StartContest(ctx, 1, ContestRoundGold); !errors.Is(err, ErrUnclaimed) {
			t.Fatalf("second round at once: %v", err)
		}
		for range contestMoves {
			if !swapSomewhere(ctx, s) {
				if _, err := s.MixContest(ctx, 1); err != nil {
					t.Fatal(err)
				}
			}
		}
		if swapSomewhere(ctx, s) {
			t.Fatal("moved without moves left")
		}
		if contest, err := s.ExtendContest(ctx, 1); err != nil || contest.Left != contestExtra {
			t.Fatalf("extension: %+v %v", contest.Left, err)
		}
		if _, err := s.ExtendContest(ctx, 1); !errors.Is(err, ErrTopPlays) {
			t.Fatalf("second extension: %v", err)
		}
		ended, err := s.EndContest(ctx, 1)
		if err != nil {
			t.Fatal(err)
		}
		best = max(best, ended.Points)
		if again, _ := s.Contest(ctx, 1); again.Playing() || again.RoundGold() != ContestRoundGold {
			t.Fatalf("after the end: %+v", again)
		}
	}
	t.Logf("best of the first possible swaps: %d", best)
	if award := (Contest{Points: 1100}).Award(); award != 480 {
		t.Fatalf("two stars pay %d", award)
	}
}

func swapSomewhere(ctx context.Context, s *Service) bool {
	for cell := contestField.hidden * contestField.columns; cell < contestField.rows*contestField.columns; cell++ {
		for _, other := range []int{cell + 1, cell + contestField.columns} {
			if _, _, err := s.SwapContest(ctx, 1, cell, other); err == nil {
				return true
			}
		}
	}
	return false
}
