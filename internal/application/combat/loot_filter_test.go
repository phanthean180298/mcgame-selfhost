package combat

import (
	"encoding/json"
	"testing"

	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

func TestIsUnfinishedLoot(t *testing.T) {
	gm := gamedata.NewManager(nil, zap.NewNop())
	var records []json.RawMessage
	for _, tpl := range []models.ItemTemplateTemplate{{ID: 2906, Type: 518}, {ID: 3228, Type: 519}} {
		raw, err := json.Marshal(tpl)
		if err != nil {
			t.Fatal(err)
		}
		records = append(records, raw)
	}
	if err := gm.GetCache().LoadTable(models.TableItemTemplate, records); err != nil {
		t.Fatal(err)
	}
	cases := map[string]struct {
		templateID, tableType int
		want                  bool
	}{
		"wing feather":            {2906, 29, true},
		"magic weapon stone":      {3228, 29, false},
		"equipment with same id":  {2906, 19, false},
		"template that is absent": {1, 29, false},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			if got := isUnfinishedLoot(gm, tc.templateID, tc.tableType); got != tc.want {
				t.Fatalf("got %v, want %v", got, tc.want)
			}
		})
	}
}
