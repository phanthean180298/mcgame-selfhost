package scene

import (
	"context"
	"encoding/json"
	"testing"

	"mcgame-server/internal/gamedata/models"
	infrartmp "mcgame-server/internal/infrastructure/rtmp"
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
