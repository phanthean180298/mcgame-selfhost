package star

import "testing"

func TestOnlyStarStonesAreExchanged(t *testing.T) {
	for id, want := range map[int]bool{1: false, 3315: false, 3316: true, 3327: true, 3328: false} {
		if isExchangeStone(id) != want {
			t.Errorf("item %d: exchangeable %v", id, !want)
		}
	}
}
