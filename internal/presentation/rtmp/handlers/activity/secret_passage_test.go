// Checks who may be in the passage: everybody in its hour, afterwards nobody without the book.
package activity

import (
	"context"
	"testing"
	"time"

	"mcgame-server/internal/domain/eventplan"
)

func TestPassageIsOpenInItsHourOnly(t *testing.T) {
	h := &Handler{}
	for hour, want := range map[int]bool{20: false, 21: true, 22: false} {
		now := time.Date(2026, 12, 30, hour, 0, 0, 0, eventplan.Zone)
		if got := h.mayStayInPassage(context.Background(), 1, now); got != want {
			t.Errorf("at %d: %v, want %v", hour, got, want)
		}
	}
}

func TestPassageBooksAreCharms(t *testing.T) {
	h := &Handler{}
	for item, want := range map[int]bool{128: true, 2137: true, 129: false} {
		if h.IsCharm(item) != want {
			t.Errorf("item %d: charm %v", item, !want)
		}
	}
}
