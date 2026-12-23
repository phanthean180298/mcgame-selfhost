package item

import "testing"

func TestGemSwapAllowed(t *testing.T) {
	for _, c := range []struct {
		from, to int
		want     bool
	}{{55, 59, true}, {60, 64, true}, {55, 60, false}, {60, 55, false}, {55, 55, false}, {54, 55, false}, {64, 65, false}} {
		if got := gemSwapAllowed(c.from, c.to); got != c.want {
			t.Fatalf("gemSwapAllowed(%d, %d) = %v", c.from, c.to, got)
		}
	}
}
