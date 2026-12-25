// The tool kit is found by fishing and by gathering; a rod or gloves only by their own.
package item

import (
	"context"
	"encoding/json"
	"testing"

	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

type wornItems struct {
	domainitem.Repository
	worn []*domainitem.Item
}

func (r wornItems) FindEquipped(context.Context, int64) ([]*domainitem.Item, error) {
	return r.worn, nil
}

func TestWornToolAcceptsTheKitForBothUses(t *testing.T) {
	const gloves, rod, kit = 1200, 1201, 1202
	rows := []json.RawMessage{}
	for id, kind := range map[int]int{1: gloves, 2: rod, 3: kit} {
		row, err := json.Marshal(map[string]any{"id": id, "type": kind})
		if err != nil {
			t.Fatal(err)
		}
		rows = append(rows, row)
	}
	data := gamedata.NewManager(nil, zap.NewNop())
	if err := data.GetCache().LoadTable(models.TableEquiptTemplate, rows); err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		worn, use int
		found     bool
	}{{1, gloves, true}, {1, rod, false}, {2, rod, true}, {2, gloves, false}, {3, gloves, true}, {3, rod, true}} {
		s := NewService(wornItems{worn: []*domainitem.Item{{TemplateID: tc.worn, SlotType: domainitem.SlotTypeEquipped}}}, zap.NewNop())
		s.SetGameDataManager(data)
		tool, _, err := s.WornTool(context.Background(), 1, tc.use, kit)
		if err != nil || (tool != nil) != tc.found {
			t.Errorf("template %d for use %d: tool %v, err %v", tc.worn, tc.use, tool, err)
		}
	}
}
