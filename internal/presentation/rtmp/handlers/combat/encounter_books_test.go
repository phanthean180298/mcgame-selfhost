package combat

import (
	"testing"

	appbuff "mcgame-server/internal/application/buff"
)

func TestRateWithBooks(t *testing.T) {
	cases := []struct {
		rate  float64
		rules appbuff.EncounterRules
		want  float64
	}{
		{0.1, appbuff.EncounterRules{}, 0.1},
		{0.1, appbuff.EncounterRules{Sure: true}, 1},
		{0, appbuff.EncounterRules{Sure: true}, 0},
		{0.1, appbuff.EncounterRules{None: true, Sure: true}, 0},
	}
	for _, c := range cases {
		if got := rateWithBooks(c.rate, c.rules); got != c.want {
			t.Errorf("rate %v with %+v = %v, want %v", c.rate, c.rules, got, c.want)
		}
	}
}
