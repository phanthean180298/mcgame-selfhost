package mount

import (
	"context"
	"testing"
	"time"
)

func TestRideLookShowsTheFormInUse(t *testing.T) {
	const burin = 2050080010021
	now := time.Now().UnixMilli()
	for name, test := range map[string]struct {
		use    int
		expiry int64
		want   int64
	}{
		"on foot":        {noDress, permanentExpiry, 0},
		"riding":         {20, permanentExpiry, burin},
		"still has time": {20, now + 60_000, burin},
		"ran out":        {20, now - 60_000, 0},
		"not owned":      {2, permanentExpiry, 0},
	} {
		s, _ := newDressTestService(t)
		state := defaultMountState()
		state.UseDress = test.use
		state.ExtraDresses["20"] = test.expiry
		if err := s.saveState(context.Background(), 1, state); err != nil {
			t.Fatal(err)
		}
		if got, shown := s.RideLook(context.Background(), 1); got != test.want || shown != (test.want > 0) {
			t.Errorf("%s: %d %v, want %d", name, got, shown, test.want)
		}
	}
}
