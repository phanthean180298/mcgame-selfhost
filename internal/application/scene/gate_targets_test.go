// Gates without a partner land where the table says, the inferred pairs lead back to each other, and
// normal gates still land beside their partner.
package scene

import (
	"encoding/json"
	"testing"

	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

func gateService(t *testing.T, gates ...models.SceneitemInstanceTemplate) *Service {
	t.Helper()
	rows := make([]json.RawMessage, 0, len(gates))
	for _, gate := range gates {
		raw, err := json.Marshal(gate)
		if err != nil {
			t.Fatal(err)
		}
		rows = append(rows, raw)
	}
	data := gamedata.NewManager(nil, zap.NewNop())
	if err := data.GetCache().LoadTable(models.TableSceneitemInstance, rows); err != nil {
		t.Fatal(err)
	}
	return &Service{gameDataManager: data, logger: zap.NewNop()}
}

func TestGateDestinations(t *testing.T) {
	service := gateService(t,
		models.SceneitemInstanceTemplate{ID: 732, Tid: 38, PosMapID: 1, PosX: 1649, PosY: 1306, From: 733},
		models.SceneitemInstanceTemplate{ID: 733, Tid: 38, PosMapID: 2, PosX: 120, PosY: 63, From: 732},
		models.SceneitemInstanceTemplate{ID: 757, Tid: 38, PosMapID: 3, PosX: 53, PosY: 1094},
		models.SceneitemInstanceTemplate{ID: 1790, Tid: 38, PosMapID: 140106},
	)
	want := map[int]*TeleportDestination{
		732: {MapID: 2, X: 220, Y: 163}, 733: {MapID: 1, X: 1749, Y: 1406}, 757: {MapID: 1, X: 1823, Y: 704}, 1790: nil, 9999: nil,
	}
	for gate, expected := range want {
		got, err := service.GetTeleportDestination(gate)
		if err != nil || (got == nil) != (expected == nil) || (got != nil && *got != *expected) {
			t.Errorf("gate %d = %+v, %v; want %+v", gate, got, err, expected)
		}
	}
}

func TestInferredPairsLeadToEachOther(t *testing.T) {
	maps := map[int]int{762: 10, 768: 27, 3471: 44, 3472: 21, 1455: 9, 1456: 2000}
	for gate, partner := range map[int]int{762: 768, 768: 762, 3471: 3472, 3472: 3471, 1455: 1456, 1456: 1455} {
		landing, ok := LandingWithoutPartner(gate)
		if !ok || landing.MapID != maps[partner] {
			t.Errorf("gate %d leads to map %d, want %d", gate, landing.MapID, maps[partner])
		}
	}
}

func TestPassageGatesLeadToTheFloorOfTheirName(t *testing.T) {
	for gate, floor := range map[int]int{1477: 140105, 1478: 140106, 1947: 140105} {
		if there, known := LandingWithoutPartner(gate); !known || there.MapID != floor {
			t.Errorf("gate %d leads to %+v, want map %d", gate, there, floor)
		}
	}
}

func TestDesertGatesLeadToEachOther(t *testing.T) {
	floors := map[int]int{1418: 500, 1419: 501, 1420: 501, 1421: 502, 1422: 502, 1424: 503, 1425: 503, 1426: 504}
	partners := map[int]int{1418: 1419, 1420: 1421, 1422: 1424, 1425: 1426}
	for gate := 1427; gate < 1442; gate += 2 {
		partners[gate], floors[gate], floors[gate+1] = gate+1, 502, 502
	}
	for gate, partner := range partners {
		there, known := LandingWithoutPartner(gate)
		back, knownBack := LandingWithoutPartner(partner)
		if !known || !knownBack || there.MapID != floors[partner] || back.MapID != floors[gate] {
			t.Errorf("gates %d and %d lead to %+v and %+v", gate, partner, there, back)
		}
	}
	if out, _ := LandingWithoutPartner(1423); out.MapID != 14 {
		t.Errorf("the way out leads to map %d", out.MapID)
	}
	if start, _ := LandingWithoutPartner(1779); start.MapID != 502 {
		t.Errorf("the way to the start leads to map %d", start.MapID)
	}
}
