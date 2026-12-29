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
		{ID: 6, Cid: 20, Sid: 3307}, {ID: 7, Cid: 20, Sid: 3308}, {ID: 8, Cid: 20, Sid: 3319}, {ID: 9, Cid: 20, Sid: 3308},
		{ID: 10, Cid: 953, Sid: 5417}, {ID: 11, Cid: 953, Sid: 5461}, {ID: 12, Cid: 953, Sid: 5464},
		{ID: 13, Cid: 2290, Sid: 7026}, {ID: 14, Cid: 2290, Sid: 7029},
	})
	loadRows(t, manager, models.TableSkill, []models.SkillTemplate{{ID: 6712}, {ID: 7017}, {ID: 7032}})
	loadRows(t, manager, models.TableCreatureHandbook, []models.CreatureHandbookTemplate{
		{ID: 1, RelateID: 2145, EvolutionID: 2146}, {ID: 2, RelateID: 19, EvolutionID: 1407}, {ID: 3, RelateID: 1672}, {ID: 4, RelateID: 2290, EvolutionID: 2291},
	})
	service := NewService(nil, zap.NewNop())
	service.SetGameDataManager(manager)

	cases := map[int][]int{
		2145: {6721, 6751, 6712},
		2146: {6721, 6751, 6712},
		19:   {3309, 3310},
		1407: {3309, 3310},
		20:   {3307, 3308, 3319},
		953:  {5417, 5461, 5464},
		1432: {5417, 5461, 5464},
		1672: {},
		2290: {7026, 7029, 7017, 7032},
		2291: {7026, 7029, 7017, 7032},
		0:    {},
	}
	for creature, want := range cases {
		if got := service.defaultSkills(creature); !slices.Equal(got, want) {
			t.Errorf("creature %d: %v, want %v", creature, got, want)
		}
	}
}
