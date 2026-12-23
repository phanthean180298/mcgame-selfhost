// Open-sourced by BaoLT

// Floors open in order, the award is taken once a day, and a new day keeps only the highest floor.
package nineboss

import (
	"context"
	"errors"
	"testing"
	"time"
)

type memory struct {
	version int
	state   []byte
}

func (m *memory) Get(context.Context, int64, string) (int, []byte, error) {
	return m.version, m.state, nil
}

func (m *memory) Save(_ context.Context, _ int64, _ string, _ int, state []byte) (bool, error) {
	m.version, m.state = m.version+1, state
	return true, nil
}

func TestFloorsAndAwards(t *testing.T) {
	ctx := context.Background()
	service := NewService(&memory{})
	now := time.Date(2026, 12, 23, 9, 0, 0, 0, time.Local)
	service.now = func() time.Time { return now }
	if err := service.CanAttack(ctx, 1, MinLevel-1, 1); !errors.Is(err, ErrLevel) {
		t.Fatalf("level: %v", err)
	}
	if err := service.CanAttack(ctx, 1, MinLevel, 2); !errors.Is(err, ErrClosed) {
		t.Fatalf("second floor first: %v", err)
	}
	if _, _, err := service.Take(ctx, 1, true); !errors.Is(err, ErrNothing) {
		t.Fatalf("nothing beaten: %v", err)
	}
	for floor := 1; floor <= 2; floor++ {
		if first, err := service.Beaten(ctx, 1, floor); err != nil || !first {
			t.Fatalf("floor %d: %v %v", floor, first, err)
		}
	}
	if first, _ := service.Beaten(ctx, 1, 1); first {
		t.Fatal("first reward twice")
	}
	if floor, _, err := service.Take(ctx, 1, false); err != nil || floor != 2 {
		t.Fatalf("award: %d %v", floor, err)
	}
	if _, _, err := service.Take(ctx, 1, true); !errors.Is(err, ErrTaken) {
		t.Fatalf("second award: %v", err)
	}
	now = now.AddDate(0, 0, 1)
	if _, _, err := service.Take(ctx, 1, false); !errors.Is(err, ErrNothing) {
		t.Fatalf("free award without a win: %v", err)
	}
	if floor, _, err := service.Take(ctx, 1, true); err != nil || floor != 2 {
		t.Fatalf("paid award: %d %v", floor, err)
	}
}
