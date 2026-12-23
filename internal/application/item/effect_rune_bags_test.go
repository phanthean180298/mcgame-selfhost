// Open-sourced by BaoLT

package item

import (
	"encoding/json"
	"testing"

	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

func TestRuneBagPicksTheNamedRuneOrTheColour(t *testing.T) {
	manager := gamedata.NewManager(nil, zap.NewNop())
	rows := []json.RawMessage{
		json.RawMessage(`{"id":41,"name":"Phù Văn Công VL Tím","level":1,"qulity":4,"prop_type":4}`),
		json.RawMessage(`{"id":42,"name":"Phù Văn Công VL Tím","level":2,"qulity":4,"prop_type":4}`),
		json.RawMessage(`{"id":801,"name":"Phù Văn Công VL Tím (Pet)","level":1,"qulity":4,"prop_type":4}`),
		json.RawMessage(`{"id":421,"name":"Phù Văn Xuyên PN Tím","level":1,"qulity":4,"prop_type":14}`),
		json.RawMessage(`{"id":31,"name":"Phù Văn Sinh Mệnh Cam","level":1,"qulity":5,"prop_type":1}`),
	}
	if err := manager.GetCache().LoadTable(models.TableDecoRune, rows); err != nil {
		t.Fatal(err)
	}
	h := &runeBagEffectHandler{service: &Service{gameDataRec: manager}}
	cases := []struct {
		id   int64
		name string
		want map[int]bool
	}{
		{5133, "Túi Quà Phù Văn Công Vật Lý Tím", map[int]bool{41: true}},
		{5146, "Túi Quà Phù Văn Công Vật Lý Tím (Pet)", map[int]bool{801: true}},
		{5209, "Bảo Rương Phù Văn Tím", map[int]bool{41: true, 801: true}},
		{5210, "Bảo Rương Phù Văn Cam", map[int]bool{31: true}},
	}
	for _, tc := range cases {
		got := h.runes(&models.ItemTemplateTemplate{ID: tc.id, Name: tc.name})
		if len(got) != len(tc.want) {
			t.Fatalf("%s gives %d runes, want %d", tc.name, len(got), len(tc.want))
		}
		for _, rune := range got {
			if !tc.want[int(rune.ID)] {
				t.Errorf("%s must not give rune %d", tc.name, rune.ID)
			}
		}
	}
}
