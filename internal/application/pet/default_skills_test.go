package pet

import (
	"encoding/json"
	"slices"
	"testing"

	"go.uber.org/zap"

	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"
)

func loadRows[T any](t *testing.T, manager *gamedata.Manager, table string, entries []T) {
	t.Helper()
	rows := make([]json.RawMessage, 0, len(entries))
	for _, entry := range entries {
		raw, err := json.Marshal(entry)
		if err != nil {
			t.Fatal(err)
		}
		rows = append(rows, raw)
	}
	if err := manager.GetCache().LoadTable(table, rows); err != nil {
		t.Fatal(err)
	}
}

func TestDivineBeastsAreBornWithTheirMainSkill(t *testing.T) {
	manager := gamedata.NewManager(nil, zap.NewNop())
	loadRows(t, manager, models.TableCreatureSkill, []models.CreatureSkillTemplate{
		{ID: 1, Cid: 2145, Sid: 6721}, {ID: 2, Cid: 2145, Sid: 6751},
		{ID: 3, Cid: 19, Sid: 3309}, {ID: 4, Cid: 19, Sid: 3310}, {ID: 5, Cid: 19, Sid: 3309},
	})
	loadRows(t, manager, models.TableSkill, []models.SkillTemplate{{ID: 6712}})
	loadRows(t, manager, models.TableCreatureHandbook, []models.CreatureHandbookTemplate{
		{ID: 1, RelateID: 2145, EvolutionID: 2146}, {ID: 2, RelateID: 19, EvolutionID: 1407}, {ID: 3, RelateID: 1672},
	})
	service := NewService(nil, zap.NewNop())
	service.SetGameDataManager(manager)

	cases := map[int][]int{
		2145: {6721, 6751, 6712},
		2146: {6721, 6751, 6712},
		19:   {3309, 3310},
		1407: {3309, 3310},
		1672: {},
		0:    {},
	}
	for creature, want := range cases {
		if got := service.defaultSkills(creature); !slices.Equal(got, want) {
			t.Errorf("creature %d: %v, want %v", creature, got, want)
		}
	}
}
