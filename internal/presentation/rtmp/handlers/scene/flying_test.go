package scene

import (
	"context"
	"encoding/json"
	"testing"

	appgroup "mcgame-server/internal/application/group"
	domaingroup "mcgame-server/internal/domain/group"
	"mcgame-server/internal/gamedata/models"
	infrartmp "mcgame-server/internal/infrastructure/rtmp"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"

	"go.uber.org/zap/zaptest"
)

func TestFlight_IsSeenByPeopleWhoComeLaterAndEndsWhereNobodyCanFly(t *testing.T) {
	h, conn, _ := createTestSceneHandler(t, 1, 1)
	open, closed := models.MapTemplate{ID: 1, Flyable: 1}, models.MapTemplate{ID: 2, Flyable: -1}
	if err := h.gameData.GetCache().LoadTable(models.TableMap, []json.RawMessage{mustJSON(t, open), mustJSON(t, closed)}); err != nil {
		t.Fatal(err)
	}
	h.sceneManager = infrartmp.NewSceneManager()
	h.lookupConnFn = func(string) *infrartmp.Connection { return conn }
	conn.SetSceneInfo(1, 1)
	h.sceneManager.AddToScene(0, 1, conn)
	ctx := &infrartmp.RPCContext{Context: context.Background(), CharacterID: "1", Connection: conn}

	_, _ = h.BeginFlying(ctx, nil)
	if conn.IsFlying() {
		t.Fatal("flew without a flyer")
	}
	h.fly(ctx, 1, 1, true)
	look := map[string]interface{}{}
	h.attachShowPetObject(context.Background(), 1, look)
	if look["isFlying"] != true {
		t.Fatal("others do not see the flight")
	}
	conn.SetSceneInfo(2, 1)
	h.landOutsideTheSky(conn, 2)
	if conn.IsFlying() {
		t.Fatal("still in the air on a map without a sky")
	}
}

func TestFlight_StaysWithTheWholeGroupOnAnotherMap(t *testing.T) {
	for _, place := range []struct {
		name                    string
		mapID                   int
		leaderFlies, memberFlew bool
		want                    bool
	}{
		{"both fly on", 3, true, true, true},
		{"the member is taken along", 3, true, false, true},
		{"nobody flew", 3, false, false, false},
		{"no sky there", 2, true, true, false},
	} {
		t.Run(place.name, func(t *testing.T) {
			h, leader, _ := createTestSceneHandler(t, 1, 1)
			maps := []json.RawMessage{mustJSON(t, models.MapTemplate{ID: 1, Flyable: 1}), mustJSON(t, models.MapTemplate{ID: 2, Flyable: -1}), mustJSON(t, models.MapTemplate{ID: 3, Flyable: 1})}
			if err := h.gameData.GetCache().LoadTable(models.TableMap, maps); err != nil {
				t.Fatal(err)
			}
			member := infrartmp.NewConnection(2, &stubNetConn{}, nil, zaptest.NewLogger(t))
			h.sceneManager = infrartmp.NewSceneManager()
			h.lookupConnFn = func(id string) *infrartmp.Connection {
				if id == "1" {
					return leader
				}
				return member
			}
			service := appgroup.NewService(&fakeGroupRepo{groups: map[int64]*domaingroup.Group{
				1: {ID: 1, LeaderID: 1, Members: []domaingroup.Member{{CharID: 1, IsLeader: true}, {CharID: 2}}},
			}})
			leader.SetSceneInfo(place.mapID, 1)
			member.SetSceneInfo(1, 2)
			leader.SetFlying(place.leaderFlies)
			member.SetFlying(place.memberFlew)
			refreshed := 0
			follow := &rtmputils.GroupTransportDeps{
				GroupService: service, CharService: h.charService, SceneService: h.sceneService, SceneManager: h.sceneManager,
				LookupConn: h.lookupConnFn, RefreshGroupState: func(context.Context, int64) { refreshed++ },
			}
			follow.FollowLeaderToMap(context.Background(), 1, 1, place.mapID, 10, 10)
			h.landOutsideTheSky(member, place.mapID)
			if member.IsFlying() != place.want || h.sceneService.IsInTheAir(2) != place.want {
				t.Fatalf("the member flies: %v, want %v", member.IsFlying(), place.want)
			}
			char, err := h.charService.GetByID(context.Background(), 1)
			if err != nil {
				t.Fatal(err)
			}
			if look := h.sceneService.GetCharacterForClient(char); look["isFlying"] != (place.leaderFlies && place.want) {
				t.Fatalf("a picture without the help of the scene handler says isFlying = %v", look["isFlying"])
			}
			if refreshed != 1 {
				t.Fatalf("the group state went out %d times", refreshed)
			}
		})
	}
}
