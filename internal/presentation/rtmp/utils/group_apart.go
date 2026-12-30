// Whether two members of a group stand on different maps or channels, as far as their connections tell.
package utils

import "mcgame-server/internal/infrastructure/rtmp"

func StandApart(leader, member *rtmp.Connection) bool {
	if leader == nil || member == nil {
		return false
	}
	leaderMap, _ := leader.GetSceneInfo()
	memberMap, _ := member.GetSceneInfo()
	if leaderMap <= 0 || memberMap <= 0 {
		return false
	}
	return leaderMap != memberMap || leader.GetChannelID() != member.GetChannelID()
}
