package gamedata

import (
	"encoding/json"
	"testing"

	"go.uber.org/zap"

	"mcgame-server/internal/gamedata/models"
)

func TestOrdinaryPetsAreCaughtOnAMap(t *testing.T) {
	manager := NewManager(nil, zap.NewNop())
	load := func(table string, rows ...string) {
		raw := make([]json.RawMessage, 0, len(rows))
		for _, row := range rows {
			raw = append(raw, json.RawMessage(row))
		}
		if err := manager.GetCache().LoadTable(table, raw); err != nil {
			t.Fatal(err)
		}
	}
	load(models.TableCreature,
		`{"id":1,"name":"caught on a map","catchable":1,"class_ids":3}`,
		`{"id":2,"name":"caught, on no map","catchable":5,"class_ids":3}`,
		`{"id":3,"name":"on a map, never caught","catchable":0,"class_ids":3}`,
		`{"id":4,"name":"divine","catchable":1,"class_ids":10}`,
		`{"id":91,"name":"Hổ Bì Dương","catchable":0,"class_ids":10}`,
		`{"id":367,"name":"Tân Niên Kim Ngưu","catchable":0,"class_ids":10}`)
	load(models.TableMapCreature, `{"id":1,"cid":1,"mid":7}`, `{"id":2,"cid":3,"mid":7}`, `{"id":3,"cid":4,"mid":7}`)
	for id, want := range map[int]bool{1: true, 2: false, 3: false, 4: false, 5: false, 91: false, 367: false} {
		if got := manager.IsWildPet(id); got != want {
			t.Errorf("creature %d ordinary: %v, want %v", id, got, want)
		}
	}
}
