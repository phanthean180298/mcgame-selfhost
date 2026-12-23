package quest

import "testing"

func TestMissingGrantAmount_DoesNotRewardTakingAQuestAgain(t *testing.T) {
	cases := []struct{ amount, held, want int }{
		{amount: 1, held: 0, want: 1},
		{amount: 1, held: 1, want: 0},
		{amount: 3, held: 1, want: 2},
		{amount: 1, held: 5, want: 0},
	}
	for _, tc := range cases {
		if got := missingGrantAmount(tc.amount, tc.held); got != tc.want {
			t.Errorf("missingGrantAmount(%d, %d) = %d, want %d", tc.amount, tc.held, got, tc.want)
		}
	}
}
