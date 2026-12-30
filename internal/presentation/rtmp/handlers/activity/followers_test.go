// Checks who goes along with a leader: only the leader leads, who stepped aside is left alone, and who is not free is named.
package activity

import (
	"slices"
	"testing"

	domaingroup "mcgame-server/internal/domain/group"
)

func TestPickFollowers(t *testing.T) {
	group := &domaingroup.Group{LeaderID: 7, Members: []domaingroup.Member{{CharID: 7, IsLeader: true}, {CharID: 3}, {CharID: 5, AFK: true}, {CharID: 9}}}
	isFree := func(id int64) bool { return id != 9 }

	led := pickFollowers(group, 7, isFree)
	if !slices.Equal(led.here, []int64{3}) || !slices.Equal(led.kept, []int64{9}) {
		t.Fatalf("leader brings %v and leaves %v, want [3] and [9]", led.here, led.kept)
	}
	for name, team := range map[string]followers{"member": pickFollowers(group, 3, isFree), "nobody": pickFollowers(nil, 7, isFree)} {
		if len(team.here)+len(team.kept) != 0 {
			t.Fatalf("%s brings %v and leaves %v, want nobody", name, team.here, team.kept)
		}
	}
}
