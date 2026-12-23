// A spectator is told to leave once, after the last rounds were sent, and not after an ordinary round.
package combat

import (
	"testing"
	"time"
)

type recordingWatcher struct{ methods []string }

func (r *recordingWatcher) SendCallback(method string, _ ...interface{}) error {
	r.methods = append(r.methods, method)
	return nil
}

func TestSpectatorLeavesAfterTheLastRound(t *testing.T) {
	seen := &recordingWatcher{}
	left := 0
	viewer := &spectator{
		target: seen,
		after:  func(_ time.Duration, run func()) { run() },
		gone:   func(*spectator) { left++ },
	}
	ordinary := []interface{}{[]map[string]interface{}{{"sid": 1}}}
	last := []interface{}{[]map[string]interface{}{{"sid": 1}}, []map[string]interface{}{{"end": true}}}
	_ = viewer.SendCallback("onBattlePlayList", ordinary)
	if left != 0 {
		t.Fatal("left after an ordinary round")
	}
	_ = viewer.SendCallback("onBattlePlayList", last)
	viewer.leave(true)
	if left != 1 || len(seen.methods) != 3 || seen.methods[2] != "onWatchEnd" {
		t.Fatalf("left %d times, sent %v", left, seen.methods)
	}
}
