package rtmp

import "testing"

func TestIsBackgroundCall(t *testing.T) {
	cases := map[string]bool{
		"getMazePreDate":      true,
		"initPVPRoom":         true,
		"updateQiLingProp":    true,
		"getAnniversaryAward": false,
		"getRedEnvelope":      false,
		"enterMaze":           false,
		"addWingStar":         false,
		"buyLimitTimeItem":    false,
	}
	for method, want := range cases {
		if got := isBackgroundCall(method); got != want {
			t.Errorf("isBackgroundCall(%q) = %v, want %v", method, got, want)
		}
	}
}
