// What the one who fled from a group battle is shown.
package combat

import "testing"

func TestRoundsUntilGoneStopsAfterTheOwnFading(t *testing.T) {
	deed := func(sid, bid int) map[string]interface{} { return map[string]interface{}{"sid": sid, "bid": bid} }
	rounds := [][]map[string]interface{}{{deed(10, 10130)}, {deed(10, behaviorFading), deed(15, behaviorFading)}, {deed(0, 3)}}
	seen := roundsUntilGone(rounds, 10)
	if len(seen) != 3 {
		t.Fatalf("%d rounds, want the steps, the fading and the end", len(seen))
	}
	end := seen[2].([]map[string]interface{})[0]
	if end["end"] != true || end["result"] != resultFled {
		t.Errorf("last round %v, want the end with result 2", end)
	}
}
