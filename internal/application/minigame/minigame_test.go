// Open-sourced by BaoLT

// Daily limits, one reward per play and the card hands.
package minigame

import (
	"context"
	"errors"
	"testing"
)

type memory struct {
	version int
	raw     []byte
}

func (m *memory) Get(context.Context, int64, string) (int, []byte, error) {
	return m.version, m.raw, nil
}

func (m *memory) Save(_ context.Context, _ int64, _ string, version int, raw []byte) (bool, error) {
	if version != m.version {
		return false, nil
	}
	m.version, m.raw = m.version+1, raw
	return true, nil
}

func newTest() *Service { return NewService(&memory{}, func(n int) int { return n - 1 }) }

func TestFestivalPaysEachWinOnce(t *testing.T) {
	ctx, s := context.Background(), newTest()
	for range 3 {
		if _, err := s.FinishFestival(ctx, 1, "TwoSame", true); err != nil {
			t.Fatal(err)
		}
		if _, err := s.FinishFestival(ctx, 1, "TwoSame", true); !errors.Is(err, ErrUnclaimed) {
			t.Fatalf("second win before the reward: %v", err)
		}
		if won, err := s.TakeFestival(ctx, 1, "TwoSame"); err != nil || !won {
			t.Fatalf("take: %v %v", won, err)
		}
		if _, err := s.TakeFestival(ctx, 1, "TwoSame"); !errors.Is(err, ErrNoAward) {
			t.Fatalf("taken twice: %v", err)
		}
	}
	if _, err := s.FinishFestival(ctx, 1, "TwoSame", true); !errors.Is(err, ErrNoPlays) {
		t.Fatalf("fourth play: %v", err)
	}
	for range 5 {
		if _, err := s.AddFestivalPlay(ctx, 1, "TwoSame"); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := s.AddFestivalPlay(ctx, 1, "TwoSame"); !errors.Is(err, ErrTopPlays) {
		t.Fatalf("ninth play bought: %v", err)
	}
	if _, err := s.FinishFestival(ctx, 1, "other", true); !errors.Is(err, ErrUnknown) {
		t.Fatalf("unknown game: %v", err)
	}
}

func TestRacePaysOnlyRewardSquares(t *testing.T) {
	ctx, s := context.Background(), newTest()
	for square, want := range map[int]bool{2: true, 3: false, 6: false, 9: true} {
		if _, paid, err := s.RaceStep(ctx, 1, square, 1); err != nil || paid != want {
			t.Fatalf("square %d: %v %v", square, paid, err)
		}
	}
	if _, _, err := s.RaceStep(ctx, 1, 50, 1); !errors.Is(err, ErrMove) {
		t.Fatalf("off the board: %v", err)
	}
	if _, err := s.FinishFestival(ctx, 1, Race, false); err != nil {
		t.Fatal(err)
	}
	if won, err := s.TakeFestival(ctx, 1, Race); err != nil || won {
		t.Fatalf("lost race: %v %v", won, err)
	}
	if _, paid, err := s.RaceStep(ctx, 1, 2, 1); !errors.Is(err, ErrNoPlays) || paid {
		t.Fatalf("step without a play: %v %v", paid, err)
	}
}

func TestHandType(t *testing.T) {
	for want, hands := range map[int][][]int{
		1: {{3, 3, 3, 3, 3}}, 2: {{5, 1, 2, 4, 3}}, 3: {{2, 2, 6, 2, 2}}, 4: {{1, 1, 6, 6, 6}},
		5: {{1, 2, 3, 4, 6}, {1, 3, 4, 5, 6}, {2, 3, 4, 5, 5}}, 6: {{1, 1, 1, 3, 5}},
		7: {{1, 1, 2, 2, 5}}, 8: {{1, 1, 2, 4, 5}}, 9: {{1, 2, 3, 5, 6}},
	} {
		for _, hand := range hands {
			if got := HandType(hand); got != want {
				t.Errorf("%v is %d, want %d", hand, got, want)
			}
		}
	}
	if got := HandValue([]int{3, 3, 3, 3, 3}, 60); got != 72000 {
		t.Errorf("value %d", got)
	}
}

func TestCardSwapPrice(t *testing.T) {
	ctx, s := context.Background(), newTest()
	if _, err := s.DealCards(ctx, 1, 79); !errors.Is(err, ErrLevel) {
		t.Fatalf("level: %v", err)
	}
	if _, err := s.DealCards(ctx, 1, 80); err != nil {
		t.Fatal(err)
	}
	one := [5]bool{true}
	if cards, err := s.SwapCards(ctx, 1, one, 0); err != nil || cards.SwapPrice() != 5 {
		t.Fatalf("first swap: %+v %v", cards, err)
	}
	if _, err := s.SwapCards(ctx, 1, one, 0); !errors.Is(err, ErrPrice) {
		t.Fatalf("second swap for free: %v", err)
	}
	if value, err := s.TakeCards(ctx, 1, 80); err != nil || value != 90000 {
		t.Fatalf("take: %d %v", value, err)
	}
	if _, err := s.TakeCards(ctx, 1, 80); !errors.Is(err, ErrNoAward) {
		t.Fatalf("taken twice: %v", err)
	}
}
