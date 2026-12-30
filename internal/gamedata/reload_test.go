package gamedata

import (
	"context"
	"encoding/json"
	"errors"
	"testing"

	"go.uber.org/zap"

	"mcgame-server/internal/gamedata/models"
)

type tableRepo struct {
	Repository
	rows map[string][]json.RawMessage
	err  error
}

func (r *tableRepo) GetAllByTable(_ context.Context, table string) ([]json.RawMessage, error) {
	return r.rows[table], r.err
}

func TestReload_SwapsTheRowsAndDropsDeletedOnes(t *testing.T) {
	repo := &tableRepo{rows: map[string][]json.RawMessage{models.TableItemAward: {
		json.RawMessage(`{"id":2,"item_id":7,"award_id":20,"type":29,"count":1,"rate":100,"quality":1.5,"payload":{"choice":true}}`),
		json.RawMessage(`{"id":1,"item_id":7,"award_id":10,"type":29,"count":3,"rate":100,"quality":0,"payload":{"guaranteed":true,"color":4}}`),
	}}}
	m := NewManager(repo, zap.NewNop())
	if err := m.Reload(context.Background(), "bag_contents"); err != nil {
		t.Fatal(err)
	}
	got := m.cache.GetItemAwardsByItemID(7)
	if len(got) != 2 || got[0].AwardID != 10 || !got[0].IsGuaranteed() || got[0].Color() != 4 || !got[1].IsChoice() || got[1].Quality != 1.5 {
		t.Fatalf("rows = %+v", got)
	}

	repo.err = errors.New("down")
	if err := m.Reload(context.Background(), "bag_contents"); err == nil || len(m.cache.GetItemAwardsByItemID(7)) != 2 {
		t.Fatal("a failed read must keep the old rows")
	}

	repo.err, repo.rows = nil, map[string][]json.RawMessage{}
	if err := m.Reload(context.Background(), "bag_contents"); err != nil || len(m.cache.GetItemAwardsByItemID(7)) != 0 {
		t.Fatalf("deleted rows must go, err = %v", err)
	}
	if err := m.Reload(context.Background(), "data_tbl_item_template"); err == nil {
		t.Fatal("an empty item table must be refused")
	}
	if err := m.Reload(context.Background(), "data_tbl_map"); err == nil {
		t.Fatal("a table outside the list must be refused")
	}
}

func TestReload_MovesTheThingsOfAMap(t *testing.T) {
	table := models.TableSceneitemInstance
	repo := &tableRepo{rows: map[string][]json.RawMessage{table: {json.RawMessage(`{"id":5,"pos_x":10,"pos_y":20}`)}}}
	m := NewManager(repo, zap.NewNop())
	for _, x := range []string{"10", "77"} {
		repo.rows[table] = []json.RawMessage{json.RawMessage(`{"id":5,"pos_x":` + x + `,"pos_y":20}`)}
		if err := m.Reload(context.Background(), sceneItemTable); err != nil {
			t.Fatal(err)
		}
	}
	if got := m.GetSceneItemInstance(5); got == nil || got.PosX != 77 {
		t.Fatalf("thing = %+v", got)
	}
	repo.rows = nil
	if err := m.Reload(context.Background(), sceneItemTable); err == nil || m.GetSceneItemInstance(5) == nil {
		t.Fatal("an empty table must be refused")
	}
}
