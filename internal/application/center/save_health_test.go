package center

import (
	"context"
	"testing"
	"time"

	"go.uber.org/zap"
)

func TestHealthy(t *testing.T) {
	service := NewService(nil, time.Minute, zap.NewNop())
	if err := service.Healthy(context.Background()); err != nil {
		t.Fatalf("just started: %v", err)
	}
	service.recordRound(&SaveStats{DirtyCount: 3, SavedCount: 2}, nil)
	if service.Healthy(context.Background()) == nil {
		t.Fatal("an unsaved player must be reported")
	}
	service.recordRound(&SaveStats{DirtyCount: 3, SavedCount: 3}, nil)
	if err := service.Healthy(context.Background()); err != nil {
		t.Fatalf("after a good round: %v", err)
	}
	service.lastRound.at = time.Now().Add(-4 * time.Minute)
	if service.Healthy(context.Background()) == nil {
		t.Fatal("a stuck save loop must be reported")
	}
}
