package guild

import (
	"encoding/json"
	"errors"
	"testing"

	"mcgame-server/internal/domain/grant"
	domainguild "mcgame-server/internal/domain/guild"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

func landHandler(t *testing.T) *Handler {
	t.Helper()
	manager := gamedata.NewManager(nil, zap.NewNop())
	load := func(table string, rows ...string) {
		raw := make([]json.RawMessage, 0, len(rows))
		for _, row := range rows {
			raw = append(raw, json.RawMessage(row))
		}
		if err := manager.GetCache().LoadTable(table, raw); err != nil {
			t.Fatalf("load %s: %v", table, err)
		}
	}
	load(models.TableBuilding,
		`{"id":5,"code_name":"STORE","level":1,"func_script":"showGuildWarehouse showDonatePanel"}`,
		`{"id":15,"code_name":"STORE","level":2,"func_script":"showGuildWarehouse showDonatePanel"}`,
		`{"id":18,"code_name":"ACADEMY","level":2,"func_script":"showGuildSkillPanel"}`)
	load(models.TableExtendPosition,
		`{"id":5,"mid":49,"pos_x":233,"pos_y":1466,"tid":1,"build_type":1}`,
		`{"id":1,"mid":49,"pos_x":1315,"pos_y":246,"tid":1,"build_type":1}`)
	handler := NewHandler(zap.NewNop())
	handler.SetGameDataManager(manager)
	return handler
}

func deedsOf(options []map[string]interface{}) string {
	all := ""
	for _, option := range options {
		all += option["func"].(string) + " "
	}
	return all
}

func TestPlaceOffersWhatItsStateAllows(t *testing.T) {
	handler, next := landHandler(t), 15
	for name, tc := range map[string]struct {
		building *domainguild.Building
		leads    bool
		want     string
	}{
		"empty, leader":       {nil, true, "startConstruction buildInfo "},
		"empty, member":       {nil, false, "buildInfo "},
		"site":                {&domainguild.Building{TID: 10, TargetTID: &next}, true, "buildProgress buildInfo "},
		"store, leader":       {&domainguild.Building{TID: 5}, true, "showGuildWarehouse showDonatePanel upgradeBuild buildInfo "},
		"store, member":       {&domainguild.Building{TID: 5}, false, "showGuildWarehouse showDonatePanel buildInfo "},
		"store being raised":  {&domainguild.Building{TID: 5, TargetTID: &next}, true, "showGuildWarehouse showDonatePanel buildProgress buildInfo "},
		"academy at the most": {&domainguild.Building{TID: 18}, true, "showGuildSkillPanel buildInfo "},
	} {
		if got := deedsOf(handler.placeOptions(tc.building, tc.leads)); got != tc.want {
			t.Errorf("%s: %q, want %q", name, got, tc.want)
		}
	}
}

func TestLandRowsShowBuildingsAndEmptyPlaces(t *testing.T) {
	target := 15
	rows := landHandler(t).landRows(7, []domainguild.Building{{ID: 42, Place: 5, TID: 5, TargetTID: &target}})
	if len(rows) != 2 {
		t.Fatalf("rows %v", rows)
	}
	empty, store := rows[0].(map[string]interface{}), rows[1].(map[string]interface{})
	if empty["layer"] != "0" || empty["id"] != "1" || empty["posX"] != "1315" {
		t.Errorf("empty place %v", empty)
	}
	if store["layer"] != "1" || store["id"] != "42" || store["extendId"] != "5" || store["buildState"] != "15" || store["gid"] != "7" {
		t.Errorf("store %v", store)
	}
}

func TestRefusalWordsKeepFailuresHidden(t *testing.T) {
	for _, known := range []error{grant.ErrTooPoor, grant.ErrItemChanged, grant.ErrOffline, grant.Refusal("x"), pkgerrors.Refusal("y")} {
		if words, isKnown := refusalWords(known); !isKnown || words == "" {
			t.Errorf("%v is not told", known)
		}
	}
	if words, isKnown := refusalWords(errors.New("connection refused")); isKnown {
		t.Errorf("a failure was told: %q", words)
	}
}
