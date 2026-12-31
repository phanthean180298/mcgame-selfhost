// Tests for leaving a group by the button, by the connection and by another channel, and for members who stand apart from the leader.
package group

import (
	"context"
	"testing"
	"time"

	infrartmp "mcgame-server/internal/infrastructure/rtmp"
)

func groupOfThree(t *testing.T) *roomHandlerTestEnv {
	t.Helper()
	env := newRoomHandlerTestEnv(t)
	if _, err := invited(env.service, 1001, 1002); err != nil {
		t.Fatal(err)
	}
	if _, err := env.service.Join(context.Background(), 1001, 1004); err != nil {
		t.Fatal(err)
	}
	return env
}

func mustHear(t *testing.T, env *roomHandlerTestEnv, charID int64, method string) roomCallbackCall {
	t.Helper()
	call, ok := findRoomCallback(*env.calls, charID, method)
	if !ok {
		t.Fatalf("%d did not hear %s", charID, method)
	}
	return call
}

func isAway(t *testing.T, env *roomHandlerTestEnv, charID int64) bool {
	t.Helper()
	away, err := env.service.IsMemberAFK(context.Background(), charID)
	if err != nil {
		t.Fatal(err)
	}
	return away
}

func inGroup(env *roomHandlerTestEnv, charID int64) bool {
	in, _ := env.service.IsInGroup(context.Background(), charID)
	return in
}

func TestLeaderWhoGoes_EverybodyHearsTheNewLeader(t *testing.T) {
	ways := map[string]func(*roomHandlerTestEnv){
		"button":     func(env *roomHandlerTestEnv) { _, _ = env.handler.GroupLeave(env.ctxByChar[1001], nil) },
		"connection": func(env *roomHandlerTestEnv) { _ = env.handler.HandleCharacterDisconnect(context.Background(), 1001) },
		"teleport":   func(env *roomHandlerTestEnv) { env.handler.LeaveGroupForPersonalTransport(context.Background(), 1001) },
		"channel":    func(env *roomHandlerTestEnv) { _ = env.handler.LeaveGroupForChannelChange(context.Background(), 1001) },
	}
	for name, leave := range ways {
		t.Run(name, func(t *testing.T) {
			env := groupOfThree(t)
			if _, err := env.service.SetAFK(context.Background(), 1002, true); err != nil {
				t.Fatal(err)
			}
			leave(env)
			if inGroup(env, 1001) {
				t.Fatal("the leader is still a member")
			}
			for _, charID := range []int64{1002, 1004} {
				mustHear(t, env, charID, "onGroupLeave")
				state := mustHear(t, env, charID, "onGroupJoined").args[0].(map[string]interface{})
				if away := state["groupAKFCidList"].(map[string]interface{}); len(away) != 0 {
					t.Fatalf("the new leader is shown as away: %v", away)
				}
				given := mustHear(t, env, charID, "onGroupGiveLeader").args[0].(map[string]interface{})
				if given["tid"] != int64(1002) || given["nName"] != "Member" || given["oName"] != "Leader" {
					t.Fatalf("wrong words about the new leader: %v", given)
				}
			}
			if _, ok := findRoomCallback(*env.calls, 1001, "onGroupJoined"); ok {
				t.Fatal("the one who left got the state of the group")
			}
		})
	}
}

func TestChannelChange_EndsTheMembershipForBothSides(t *testing.T) {
	env := groupOfThree(t)
	if err := env.handler.LeaveGroupForChannelChange(context.Background(), 1004); err != nil {
		t.Fatal(err)
	}
	if inGroup(env, 1004) {
		t.Fatal("still a member")
	}
	for _, charID := range []int64{1001, 1002, 1004} {
		mustHear(t, env, charID, "onGroupLeave")
	}
	if err := env.handler.LeaveGroupForChannelChange(context.Background(), 1002); err != nil {
		t.Fatal(err)
	}
	mustHear(t, env, 1001, "onGroupDismiss")
	mustHear(t, env, 1002, "onGroupDismiss")
	if inGroup(env, 1001) || inGroup(env, 1002) {
		t.Fatal("a group of one is left")
	}
	if err := env.handler.LeaveGroupForChannelChange(context.Background(), 1002); err != nil {
		t.Fatalf("without a group: %v", err)
	}
}

func TestChannelChange_LeavesARecruitingRoom(t *testing.T) {
	env := newRoomHandlerTestEnv(t)
	if _, err := env.service.CreateRoom(context.Background(), 1001, roomCreateRequest(80, 30*time.Minute)); err != nil {
		t.Fatal(err)
	}
	if _, err := env.service.Join(context.Background(), 1001, 1002); err != nil {
		t.Fatal(err)
	}
	if err := env.handler.LeaveGroupForChannelChange(context.Background(), 1001); err != nil {
		t.Fatal(err)
	}
	if inGroup(env, 1001) {
		t.Fatal("still in the room")
	}
	mustHear(t, env, 1001, "onMemberLeave")
	mustHear(t, env, 1001, "onGroupLeave")
	mustHear(t, env, 1002, "onSetRoomHost")
	if err := env.handler.LeaveGroupForChannelChange(context.Background(), 1002); err != nil {
		t.Fatal(err)
	}
	mustHear(t, env, 1002, "onGroupDismiss")
}

func TestMembersApartFromTheLeaderStepAside(t *testing.T) {
	for name, move := range map[string]func(*infrartmp.Connection){
		"another map":     func(conn *infrartmp.Connection) { conn.SetSceneInfo(1, 1004) },
		"another channel": func(conn *infrartmp.Connection) { conn.SetChannelID(0) },
	} {
		t.Run(name, func(t *testing.T) {
			env := groupOfThree(t)
			move(env.ctxByChar[1004].Connection)
			g, _ := env.service.GetGroupByMember(context.Background(), 1001)
			env.handler.BroadcastGroupJoinedByID(context.Background(), g.ID)
			if !isAway(t, env, 1004) || isAway(t, env, 1002) {
				t.Fatal("only the one who stands apart must step aside")
			}
			mustHear(t, env, 1004, "onMidNote")
			state := mustHear(t, env, 1001, "onGroupJoined").args[0].(map[string]interface{})
			if away := state["groupAKFCidList"].(map[string]interface{}); away["1004"] == nil {
				t.Fatalf("the group does not see who is away: %v", away)
			}
		})
	}
}

func TestMemberInAFightWhoWillFollowIsNoStray(t *testing.T) {
	env := groupOfThree(t)
	fighter := env.ctxByChar[1004].Connection
	leaderMap, _ := env.ctxByChar[1001].Connection.GetSceneInfo()
	fighter.SetSceneInfo(1, 1004)
	fighter.SetLeftBehind(leaderMap)
	g, _ := env.service.GetGroupByMember(context.Background(), 1001)
	env.handler.BroadcastGroupJoinedByID(context.Background(), g.ID)
	if isAway(t, env, 1004) {
		t.Fatal("stepped aside although the fight is not over")
	}
}

func TestLeaderCannotStepAside(t *testing.T) {
	env := groupOfThree(t)
	answer, err := env.handler.GroupAFK(env.ctxByChar[1001], nil)
	if err != nil || answer.(map[string]interface{})["success"] != false {
		t.Fatalf("answer %v, %v", answer, err)
	}
	if _, ok := findRoomCallback(*env.calls, 1002, "setCharactorAfk"); ok {
		t.Fatal("the group was told that the leader is away")
	}
}

func TestReqAddGroup_OnlyAsksTheLeader(t *testing.T) {
	env := groupOfThree(t)
	if _, err := env.handler.ReqAddGroup(env.ctxByChar[1003], []interface{}{float64(1001)}); err != nil {
		t.Fatal(err)
	}
	if inGroup(env, 1003) {
		t.Fatal("got in without a yes")
	}
	mustHear(t, env, 1001, "onGroupRequest")
}

func TestComeBackWithABook_StandsInTheSceneOfTheLeader(t *testing.T) {
	for _, place := range []struct{ line, mapID int }{{0, 25}, {0, 1}, {1, 1}} {
		env := newRoomHandlerTestEnv(t)
		if _, err := invited(env.service, 1001, 1002); err != nil {
			t.Fatal(err)
		}
		if _, err := env.service.Join(context.Background(), 1001, 1003); err != nil {
			t.Fatal(err)
		}
		conn, scenes := env.ctxByChar[1003].Connection, env.handler.sceneManager
		scenes.RemoveFromScene(1, 1, conn.ID)
		conn.SetChannelID(place.line)
		conn.SetSceneInfo(place.mapID, 1003)
		scenes.AddToScene(place.line, place.mapID, conn)
		before := scenes.GetScenePlayerCount(place.line, place.mapID)
		if _, err := env.handler.UnGroupAFK(env.ctxByChar[1003], []interface{}{map[string]interface{}{}}); err != nil {
			t.Fatal(err)
		}
		if mapID, _ := conn.GetSceneInfo(); mapID != 25 || conn.GetChannelID() != 1 {
			t.Fatalf("from %v: ended on map %d, channel %d", place, mapID, conn.GetChannelID())
		}
		if scenes.GetScenePlayerCount(1, 25) != 4 || scenes.GetScenePlayerCount(place.line, place.mapID) != before-1 {
			t.Fatalf("from %v: stands in the wrong scene", place)
		}
	}
}
