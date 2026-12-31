// Open-sourced by BaoLT

// A member who was in a fight when the leader walked through a gate goes after the leader as soon as the fight is over.
// Until then the member stays in the group and does not step aside. When the leader meanwhile entered a place with terms
// of its own, such as an event, the member is not brought there and steps aside.
package utils

import (
	"context"
	"strconv"
	"time"

	"mcgame-server/internal/infrastructure/rtmp"
)

const catchUpTime = time.Second

func WillCatchUp(leader, member *rtmp.Connection) bool {
	if leader == nil || member == nil || member.LeftBehind() == 0 || leader.GetChannelID() != member.GetChannelID() {
		return false
	}
	leaderMap, _ := leader.GetSceneInfo()
	return member.LeftBehind() == leaderMap
}

func (d *GroupTransportDeps) CatchUpLater(characterID int64) {
	if d == nil || d.LookupConn == nil {
		return
	}
	conn := d.LookupConn(strconv.FormatInt(characterID, 10))
	if conn == nil || conn.IsInBattle() || conn.LeftBehind() == 0 {
		return
	}
	time.AfterFunc(catchUpTime, func() { d.CatchUp(context.Background(), characterID) })
}

func (d *GroupTransportDeps) CatchUp(ctx context.Context, characterID int64) {
	conn := d.LookupConn(strconv.FormatInt(characterID, 10))
	if conn == nil || conn.IsInBattle() || conn.LeftBehind() == 0 {
		return
	}
	group, err := d.GroupService.GetGroupByMember(ctx, characterID)
	if err != nil || group == nil {
		conn.SetLeftBehind(0)
		return
	}
	leader := d.LookupConn(strconv.FormatInt(group.LeaderID, 10))
	mayFollow := WillCatchUp(leader, conn)
	conn.SetLeftBehind(0)
	if away, err := d.GroupService.IsMemberAFK(ctx, characterID); err != nil || away || !StandApart(leader, conn) {
		return
	}
	if mayFollow {
		if char, err := d.CharService.GetByID(ctx, group.LeaderID); err == nil {
			leaderMap, _ := leader.GetSceneInfo()
			memberMap, _ := conn.GetSceneInfo()
			d.bringMember(ctx, conn, group.LeaderID, characterID, memberMap, leaderMap, char.PosX, char.PosY)
		}
	}
	if d.RefreshGroupState != nil {
		d.RefreshGroupState(ctx, group.ID)
	}
}
