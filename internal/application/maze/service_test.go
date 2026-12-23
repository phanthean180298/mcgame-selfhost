// Open-sourced by BaoLT

// Daily limits, one reward per run, and the quiz.
package maze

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

func TestRunIsPaidOnce(t *testing.T) {
	ctx := context.Background()
	service := NewService(&memory{}, func(n int) int { return min(1, n-1) })
	if _, err := service.Enter(ctx, 1, 119); !errors.Is(err, ErrLevel) {
		t.Fatalf("level: %v", err)
	}
	if _, err := service.Refresh(ctx, 1, RefreshGold); !errors.Is(err, ErrPrice) {
		t.Fatalf("paid for a free refresh: %v", err)
	}
	if state, err := service.Refresh(ctx, 1, 0); err != nil || state.Chest != 2 {
		t.Fatalf("refresh: %+v %v", state, err)
	}
	if _, err := service.Enter(ctx, 1, 120); err != nil {
		t.Fatal(err)
	}
	if _, _, err := service.TakeAward(ctx, 1); !errors.Is(err, ErrNoAward) {
		t.Fatalf("award before the end: %v", err)
	}
	if _, err := service.changeRun(ctx, 1, func(state *State) error { state.Run.Pending = EventStartOrEnd; return nil }); err != nil {
		t.Fatal(err)
	}
	if state, _, err := service.Confirm(ctx, 1, nil); err != nil || !state.Run.Finished {
		t.Fatalf("end: %+v %v", state.Run, err)
	}
	if award, _, err := service.TakeAward(ctx, 1); err != nil || award.ExpRate != 7.5 {
		t.Fatalf("award: %+v %v", award, err)
	}
	if _, _, err := service.TakeAward(ctx, 1); !errors.Is(err, ErrNoAward) {
		t.Fatalf("second award: %v", err)
	}
	if _, err := service.Enter(ctx, 1, 120); !errors.Is(err, ErrNoEntries) {
		t.Fatalf("second entry: %v", err)
	}
}

func TestQuizEndsAfterItsQuestions(t *testing.T) {
	ctx := context.Background()
	service := NewService(&memory{}, func(int) int { return 0 })
	if _, err := service.Enter(ctx, 1, 120); err != nil {
		t.Fatal(err)
	}
	if _, err := service.changeRun(ctx, 1, func(state *State) error { state.Run.Pending = EventQuiz; return nil }); err != nil {
		t.Fatal(err)
	}
	if _, event, err := service.Confirm(ctx, 1, []int{4, 5}); err != nil || event != EventQuiz {
		t.Fatalf("open: %v %v", event, err)
	}
	if _, done, err := service.Answer(ctx, 1, true); err != nil || done != nil {
		t.Fatalf("first: %v %v", done, err)
	}
	if _, done, err := service.Answer(ctx, 1, false); err != nil || done == nil || done.Right != 1 {
		t.Fatalf("last: %+v %v", done, err)
	}
	if _, _, err := service.Answer(ctx, 1, true); !errors.Is(err, ErrNoEvent) {
		t.Fatalf("after the end: %v", err)
	}
}
