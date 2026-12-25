// The radar never points at a map that does not exist.
package item

import (
	"encoding/json"
	"testing"

	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

func TestRadarFindsOnlyWhoStandsOnARealMap(t *testing.T) {
	manager := gamedata.NewManager(nil, zap.NewNop())
	if err := manager.GetCache().LoadTable(models.TableMap, []json.RawMessage{json.RawMessage(`{"id":71}`)}); err != nil {
		t.Fatal(err)
	}
	handler := &Handler{gameData: manager}
	waiting := &models.NpcTemplate{ID: 1, PosMapID: 200, Fd: 2}
	standing := &models.NpcTemplate{ID: 2, PosMapID: 71, Fd: 1}
	if got := pickRadarNPC(handler.onRealMaps([]*models.NpcTemplate{waiting, standing}), 0); got != standing {
		t.Fatalf("got %+v", got)
	}
	if got := pickRadarNPC(handler.onRealMaps([]*models.NpcTemplate{waiting}), 200); got != nil {
		t.Fatalf("got %+v", got)
	}
}
