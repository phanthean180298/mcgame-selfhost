// The browser client is told about gates with a partner and gates with a landing of their own, and about
// nothing else that stands on the map.
package main

import (
	"encoding/json"
	"testing"

	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

func TestBrowserMapListsGatesThatLeadSomewhere(t *testing.T) {
	data := gamedata.NewManager(nil, zap.NewNop())
	var rows []json.RawMessage
	for _, item := range []models.SceneitemInstanceTemplate{
		{ID: 757, PosMapID: 3}, {ID: 758, PosMapID: 3, From: 812}, {ID: 812, PosMapID: 4, From: 758}, {ID: 5000, PosMapID: 3},
	} {
		raw, err := json.Marshal(item)
		if err != nil {
			t.Fatal(err)
		}
		rows = append(rows, raw)
	}
	if err := data.GetCache().LoadTable(models.TableSceneitemInstance, rows); err != nil {
		t.Fatal(err)
	}
	gates := playMaps{data: data}.Info(3).Gates
	if len(gates) != 2 || gates[0].ID != "757" || gates[0].ToMapID != 1 || gates[1].ID != "758" || gates[1].ToMapID != 4 {
		t.Fatalf("gates = %+v", gates)
	}
}
