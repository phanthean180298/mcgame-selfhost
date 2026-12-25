// Fishing pools and gathering spots answer only on the map where they stand.
package npc

import (
	"testing"

	"mcgame-server/internal/gamedata/models"
	infrartmp "mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

func TestSpotIsUsableOnlyOnItsOwnMap(t *testing.T) {
	pool := &models.NpcTemplate{PosMapID: 2}
	for mapID, want := range map[int]bool{2: true, 15: false, 0: false} {
		conn := infrartmp.NewConnection(1, &questBattleStubNetConn{}, nil, zap.NewNop())
		conn.SetSceneInfo(mapID, 1)
		if got := onMapOf(&infrartmp.RPCContext{Connection: conn}, pool); got != want {
			t.Errorf("map %d: got %v, want %v", mapID, got, want)
		}
	}
}
