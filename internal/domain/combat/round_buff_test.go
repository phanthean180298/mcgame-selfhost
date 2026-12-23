// Open-sourced by BaoLT

package combat

import (
	"testing"

	"mcgame-server/internal/domain/stats"
)

func TestRoundBuffFollowsItsCycleAndLeavesNothing(t *testing.T) {
	p := NewParticipant("1", "a", SidePlayer, false)
	p.EffStats.Set(stats.PropPhysAtk, 1000)
	p.RoundBuffs = []RoundBuff{{Slot: 1, Cycle: 5, Rounds: 2, Prop: stats.PropPhysAtk, Percent: 10}}
	want := []int64{1000, 1100, 1100, 1000, 1000, 1000, 1100, 1100, 1000}
	for i, value := range want {
		p.applyRoundBuffs(i + 1)
		if got := p.EffStats.Get(stats.PropPhysAtk); got != value {
			t.Fatalf("round %d attack = %d, want %d", i+1, got, value)
		}
	}
}
