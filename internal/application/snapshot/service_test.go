// Tests for the two-hour round: who is copied, in which order, and what a failure leaves behind.
package snapshot

import (
	"context"
	"errors"
	"slices"
	"testing"
	"time"

	"go.uber.org/zap"

	"mcgame-server/internal/application/center"
)

type fakeWorld struct {
	online []int64
	steps  []string
	copied []int64
	fail   bool
	days   int
}

func (w *fakeWorld) SaveAllDirty(context.Context) (*center.SaveStats, error) {
	w.steps = append(w.steps, "save")
	return &center.SaveStats{}, nil
}

func (w *fakeWorld) GetCachedPlayerIDs() []int64 { return w.online }

func (w *fakeWorld) Take(_ context.Context, ids []int64) (int, error) {
	w.steps = append(w.steps, "take")
	if w.fail {
		return 0, errors.New("down")
	}
	w.copied = append(w.copied, ids...)
	return len(ids), nil
}

func (w *fakeWorld) TakeAtSignIn(context.Context, int64) error { return errors.New("down") }

func (w *fakeWorld) Purge(_ context.Context, days int) (int64, error) {
	w.days = days
	return 0, nil
}

func newTestService(w *fakeWorld) *Service {
	s := NewService(w, w, func() int { return 2 }, zap.NewNop())
	s.pause = 0
	return s
}

func TestRound_CopiesOnlineAndThoseWhoLeft(t *testing.T) {
	w := &fakeWorld{online: []int64{5}}
	s := newTestService(w)
	s.BeforeSignIn(context.Background(), 3)
	s.BeforeSignIn(context.Background(), 5)

	s.round(context.Background())
	if !slices.Equal(w.copied, []int64{3, 5}) || !slices.Equal(w.steps, []string{"save", "take"}) || w.days != 2 {
		t.Fatalf("copied %v, steps %v, days %d", w.copied, w.steps, w.days)
	}

	w.copied = nil
	s.round(context.Background())
	if !slices.Equal(w.copied, []int64{5}) {
		t.Fatalf("second round copied %v, want only who is online", w.copied)
	}
}

func TestRound_FailedGroupIsTriedAgain(t *testing.T) {
	w := &fakeWorld{fail: true}
	s := newTestService(w)
	s.BeforeSignIn(context.Background(), 3)
	s.round(context.Background())
	w.fail = false
	s.round(context.Background())
	if !slices.Equal(w.copied, []int64{3}) {
		t.Fatalf("copied %v", w.copied)
	}
}

func TestUntilNext_IsTheEvenHourInVietnam(t *testing.T) {
	for at, want := range map[string]time.Duration{
		"2026-12-25T16:10:00Z": 50 * time.Minute,
		"2026-12-25T17:00:00Z": 2 * time.Hour,
		"2026-12-25T18:59:59Z": time.Second,
	} {
		now, _ := time.Parse(time.RFC3339, at)
		if got := untilNext(now); got != want {
			t.Fatalf("%s: %s, want %s", at, got, want)
		}
	}
}
