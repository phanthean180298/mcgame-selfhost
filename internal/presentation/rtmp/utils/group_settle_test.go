// Checks when the state of a group has to go out after a move: only for members who follow and stand elsewhere.
package utils

import (
	"testing"

	domaingroup "mcgame-server/internal/domain/group"
)

func TestHasStray(t *testing.T) {
	group := &domaingroup.Group{LeaderID: 7, Members: []domaingroup.Member{{CharID: 7}, {CharID: 3}, {CharID: 5, AFK: true}}}
	apart := func(ids ...int64) func(int64) bool {
		return func(id int64) bool {
			for _, one := range ids {
				if one == id {
					return true
				}
			}
			return false
		}
	}
	for name, check := range map[string]struct {
		group *domaingroup.Group
		apart func(int64) bool
		want  bool
	}{
		"member left outside": {group, apart(3), true},
		"everybody together":  {group, apart(), false},
		"already aside":       {group, apart(5), false},
		"leader is no stray":  {group, apart(7), false},
		"no group":            {nil, apart(3), false},
	} {
		if got := HasStray(check.group, check.apart); got != check.want {
			t.Errorf("%s: got %v, want %v", name, got, check.want)
		}
	}
}
