package combat

import "testing"

func TestHardCatchRate(t *testing.T) {
	cases := []struct {
		rate, difficulty int
		points           float64
		want             int
	}{
		{85, 1, 0, 85},
		{85, 1, 3, 85},
		{85, 2, 0, 43},
		{85, 5, 0, 17},
		{85, 5, 3, 43},
		{85, 5, 10, 85},
		{85, 12, 0, 7},
		{5, 12, 0, 1},
		{0, 3, 0, 0},
	}
	for _, c := range cases {
		if got := hardCatchRate(c.rate, c.difficulty, c.points); got != c.want {
			t.Errorf("rate %d, difficulty %d, points %v: got %d, want %d", c.rate, c.difficulty, c.points, got, c.want)
		}
	}
}
