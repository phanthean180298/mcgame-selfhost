// Open-sourced by BaoLT

// The mark on a deleted character survives a round trip, shows in the list and is cleared by a restore.
package auth

import (
	"context"
	"encoding/json"
	"testing"
	"time"

	"go.uber.org/zap"
)

type memoryStates struct {
	version int
	state   []byte
}

func (m *memoryStates) Get(context.Context, int64, string) (int, []byte, error) {
	return m.version, m.state, nil
}

func (m *memoryStates) Save(_ context.Context, _ int64, _ string, version int, state []byte) (bool, error) {
	if version != m.version {
		return false, nil
	}
	m.version, m.state = version+1, state
	return true, nil
}

func TestDeletionMark(t *testing.T) {
	states := &memoryStates{}
	handler := &Handler{logger: zap.NewNop(), deletions: states}
	at := time.Date(2026, 12, 23, 22, 0, 0, 0, time.UTC)

	entry := map[string]interface{}{"delTime": 0}
	handler.showDeletion(context.Background(), 1, entry)
	if deleted, err := handler.isDeleted(context.Background(), 1); err != nil || deleted || entry["delTime"] != 0 {
		t.Fatalf("fresh character: %v %v %v", deleted, err, entry)
	}

	states.state, _ = json.Marshal(deletion{Deleted: true, At: at})
	handler.showDeletion(context.Background(), 1, entry)
	if deleted, _ := handler.isDeleted(context.Background(), 1); !deleted || entry["delTime"] != at.Add(restoreTime).Unix() {
		t.Fatalf("deleted character: %v %v", deleted, entry)
	}

	states.state, _ = json.Marshal(deletion{At: at})
	if deleted, _ := handler.isDeleted(context.Background(), 1); deleted {
		t.Fatal("restored character still deleted")
	}
}
