package chat

import (
	"testing"
	"time"

	"go.uber.org/zap/zaptest"
)

func TestTakeFreeWorldMessage_OncePerFiveMinutes(t *testing.T) {
	h := NewHandler(nil, nil, nil, nil, nil, zaptest.NewLogger(t))
	start := time.Now()
	for _, step := range []struct {
		player int64
		after  time.Duration
		free   bool
	}{{1, 0, true}, {1, time.Minute, false}, {2, time.Minute, true}, {1, 4*time.Minute + 59*time.Second, false}, {1, freeWorldDelay, true}} {
		if got := h.takeFreeWorldMessage(step.player, start.Add(step.after)); got != step.free {
			t.Fatalf("player %d after %v: free %v", step.player, step.after, got)
		}
	}
}
