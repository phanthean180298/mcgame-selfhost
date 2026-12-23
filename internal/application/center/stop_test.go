// Tests for Stop: it waits for a running save, saves once more and reports what is left.
package center

import (
	"context"
	"testing"
	"time"

	"go.uber.org/zap/zaptest"
)

type unsavedCache struct {
	failures int
	calls    int
}

func (c *unsavedCache) SaveAllDirty(context.Context) (*SaveStats, error) {
	c.calls++
	if c.calls <= c.failures {
		return &SaveStats{TotalCached: 1, DirtyCount: 1}, nil
	}
	return &SaveStats{TotalCached: 1, DirtyCount: 1, SavedCount: 1}, nil
}

func (c *unsavedCache) Stats() map[string]int { return map[string]int{} }

func TestStop_WaitsForTheRunningSave(t *testing.T) {
	cache := newMockPlayerCache()
	cache.saveDelay = 100 * time.Millisecond
	service := NewService(cache, 10*time.Millisecond, zaptest.NewLogger(t))
	service.Start(context.Background())
	time.Sleep(30 * time.Millisecond)

	if err := service.Stop(context.Background()); err != nil {
		t.Fatal(err)
	}
	if got := cache.getSaveCallCount(); got < 2 {
		t.Fatalf("saves finished before Stop returned = %d, want the running one and the final one", got)
	}
}

func TestStop_RetriesThenReportsUnsavedPlayers(t *testing.T) {
	cases := map[string]struct {
		failures int
		wantErr  bool
	}{
		"recovers":     {failures: finalSaveAttempts - 1},
		"stays broken": {failures: finalSaveAttempts, wantErr: true},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			service := NewService(&unsavedCache{failures: tc.failures}, time.Hour, zaptest.NewLogger(t))
			service.Start(context.Background())
			if err := service.Stop(context.Background()); (err != nil) != tc.wantErr {
				t.Fatalf("error = %v, wantErr %v", err, tc.wantErr)
			}
		})
	}
}
