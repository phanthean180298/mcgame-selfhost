// Open-sourced by BaoLT

// Scores add up within a period, start again in the next one, and the lowest time is kept.
package scoreboard

import (
	"context"
	"testing"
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

func TestScores(t *testing.T) {
	ctx, store := context.Background(), &memory{}
	service := NewService(store, nil)
	steps := []struct {
		act  func() error
		want string
	}{
		{func() error { return service.Add(ctx, 1, "b", "w1", 10) }, `{"period":"w1","score":10}`},
		{func() error { return service.Add(ctx, 1, "b", "w1", 5) }, `{"period":"w1","score":15}`},
		{func() error { return service.Add(ctx, 1, "b", "w1", -5) }, `{"period":"w1","score":15}`},
		{func() error { return service.Lowest(ctx, 1, "b", "w2", 90) }, `{"period":"w2","score":90}`},
		{func() error { return service.Lowest(ctx, 1, "b", "w2", 95) }, `{"period":"w2","score":90}`},
	}
	for i, step := range steps {
		if err := step.act(); err != nil || string(store.state) != step.want {
			t.Fatalf("step %d: %s %v", i, store.state, err)
		}
	}
}
