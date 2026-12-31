// A member who fights while the leader walks through a gate comes after the leader once the fight is over, unless the
// leader went on to a place with terms of its own, the member stepped aside, or the leader came back.
package scene

import (
	"context"
	"testing"

	appgroup "mcgame-server/internal/application/group"
	domaingroup "mcgame-server/internal/domain/group"
	infrartmp "mcgame-server/internal/infrastructure/rtmp"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"

	"go.uber.org/zap/zaptest"
)

func TestMemberInAFightCatchesUpWithTheLeader(t *testing.T) {
	for _, course := range []struct {
		name      string
		after     func(leader *infrartmp.Connection, groups *appgroup.Service)
		wantMap   int
		refreshed int
	}{
		{"the leader waits behind the gate", func(*infrartmp.Connection, *appgroup.Service) {}, 3, 2},
		{"the leader went into an event", func(leader *infrartmp.Connection, _ *appgroup.Service) { leader.SetSceneInfo(9, 1) }, 1, 2},
		{"the leader came back", func(leader *infrartmp.Connection, _ *appgroup.Service) { leader.SetSceneInfo(1, 1) }, 1, 1},
		{"the member stepped aside", func(_ *infrartmp.Connection, groups *appgroup.Service) {
			_, _ = groups.SetAFK(context.Background(), 2, true)
		}, 1, 1},
	} {
		t.Run(course.name, func(t *testing.T) {
			h, leader, _ := createTestSceneHandler(t, 1, 1)
			member := infrartmp.NewConnection(2, &stubNetConn{}, nil, zaptest.NewLogger(t))
			lookup := func(id string) *infrartmp.Connection {
				if id == "1" {
					return leader
				}
				return member
			}
			groups := appgroup.NewService(&fakeGroupRepo{groups: map[int64]*domaingroup.Group{
				1: {ID: 1, LeaderID: 1, Members: []domaingroup.Member{{CharID: 1, IsLeader: true}, {CharID: 2}}},
			}})
			refreshed := 0
			follow := &rtmputils.GroupTransportDeps{
				GroupService: groups, CharService: h.charService, SceneService: h.sceneService, SceneManager: infrartmp.NewSceneManager(),
				LookupConn: lookup, RefreshGroupState: func(context.Context, int64) { refreshed++ },
			}
			member.SetSceneInfo(1, 2)
			member.SetBattleID("fight")
			leader.SetSceneInfo(3, 1)

			follow.FollowLeaderThroughGate(context.Background(), 1, 1, 3, 10, 10)
			follow.CatchUp(context.Background(), 2)
			if mapID, _ := member.GetSceneInfo(); mapID != 1 || !rtmputils.WillCatchUp(leader, member) {
				t.Fatalf("a member in a fight must stay on map 1 and be waited for, stands on %d", mapID)
			}
			course.after(leader, groups)
			member.ClearBattle()
			follow.CatchUp(context.Background(), 2)
			if mapID, _ := member.GetSceneInfo(); mapID != course.wantMap {
				t.Fatalf("the member stands on map %d, want %d", mapID, course.wantMap)
			}
			if member.LeftBehind() != 0 || refreshed != course.refreshed {
				t.Fatalf("still left behind on %d, state sent %d times, want %d", member.LeftBehind(), refreshed, course.refreshed)
			}
		})
	}
}
