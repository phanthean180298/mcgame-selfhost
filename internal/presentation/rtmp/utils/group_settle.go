// Open-sourced by BaoLT

// After somebody of a group was moved, whoever stands on another map than the leader steps aside, so that nobody
// is left who can neither follow nor walk. It waits a moment, because events move the members one after another.
package utils

import (
	"context"
	"strconv"
	"time"

	domaingroup "mcgame-server/internal/domain/group"
	"mcgame-server/internal/infrastructure/rtmp"
)

const settleTime = 1500 * time.Millisecond

func HasStray(group *domaingroup.Group, isApart func(memberID int64) bool) bool {
	if group == nil {
		return false
	}
	for _, member := range group.Members {
		if member.CharID != group.LeaderID && !member.AFK && isApart(member.CharID) {
			return true
		}
	}
	return false
}

func (d *GroupTransportDeps) SettleLater(characterID int64) {
	if d == nil || d.GroupService == nil || d.LookupConn == nil || d.RefreshGroupState == nil {
		return
	}
	time.AfterFunc(settleTime, func() { d.settle(characterID) })
}

func (d *GroupTransportDeps) settle(characterID int64) {
	ctx := context.Background()
	group, err := d.GroupService.GetGroupByMember(ctx, characterID)
	if err != nil || group == nil {
		return
	}
	connOf := func(id int64) *rtmp.Connection { return d.LookupConn(strconv.FormatInt(id, 10)) }
	leader := connOf(group.LeaderID)
	if HasStray(group, func(id int64) bool { return StandApart(leader, connOf(id)) }) {
		d.RefreshGroupState(ctx, group.ID)
	}
}
