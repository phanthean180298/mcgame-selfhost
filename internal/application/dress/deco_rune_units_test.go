// Rune amounts follow the client's rune tip: whole for 1/4/5/6/7/11, per 100 for the percent stats, per 10000 for the rest.
package dress

import "testing"

func TestRuneAmountsFollowTheTip(t *testing.T) {
	for _, tc := range []struct {
		prop         int
		number, want float64
	}{{4, 3750, 3750}, {13, 30000, 3}, {34, 500, 5}, {59, 500, 5}, {63, 6, 0.06}} {
		if got := runeShownValue(tc.prop, tc.number); got != tc.want {
			t.Fatalf("prop %d: %v, want %v", tc.prop, got, tc.want)
		}
	}
}
