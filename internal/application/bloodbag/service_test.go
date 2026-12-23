// The blood bag never holds more than its capacity and never gives more than it holds.
package bloodbag

import (
	"context"
	"errors"
	"testing"
)

type memoryStates struct {
	version int
	raw     []byte
}

func (m *memoryStates) Get(context.Context, int64, string) (int, []byte, error) {
	return m.version, m.raw, nil
}

func (m *memoryStates) Save(_ context.Context, _ int64, _ string, version int, raw []byte) (bool, error) {
	if version != m.version {
		return false, nil
	}
	m.version, m.raw = m.version+1, raw
	return true, nil
}

func TestPrice(t *testing.T) {
	for amount, want := range map[int64]int64{1: 1, 5000: 1, 5001: 2, Capacity: 2000} {
		if got := Price(amount); got != want {
			t.Errorf("Price(%d) = %d, want %d", amount, got, want)
		}
	}
}

func TestAddAndTake(t *testing.T) {
	ctx := context.Background()
	service := NewService(&memoryStates{})
	for _, bad := range []struct {
		slot   int
		amount int64
	}{{0, 10}, {5, 10}, {1, 0}, {1, -5}, {1, Capacity + 1}} {
		if _, err := service.Add(ctx, 1, bad.slot, bad.amount); !errors.Is(err, ErrInvalidAmount) {
			t.Errorf("Add(%d, %d) = %v", bad.slot, bad.amount, err)
		}
	}
	if _, err := service.Add(ctx, 1, CharacterHP, 100); err != nil {
		t.Fatal(err)
	}
	if err := service.Check(ctx, 1, CharacterHP, Capacity); !errors.Is(err, ErrInvalidAmount) {
		t.Errorf("over capacity: %v", err)
	}
	taken, left, err := service.Take(ctx, 1, Reserve{CharacterHP: 250, PetHP: 40, CharacterMP: -3})
	if err != nil || taken != (Reserve{CharacterHP: 100}) || left != (Reserve{}) {
		t.Fatalf("Take = %v %v %v", taken, left, err)
	}
	if got := service.Text(ctx, 1); got != empty {
		t.Errorf("Text = %s", got)
	}
}
