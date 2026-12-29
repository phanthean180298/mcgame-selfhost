// The orders of the owners reach the fight, and the film of the fight is kept with the battle.
package petarena

import (
	"context"
	"reflect"
	"testing"

	domainpetarena "mcgame-server/internal/domain/petarena"
)

func TestFight_CarriesPlacesAndOrders(t *testing.T) {
	service, _, _ := newArena(t)
	stage := &stubStage{}
	service.SetStage(stage)
	conf := map[string]interface{}{"5": map[string]interface{}{"pid": 10.0, "pos": 5.0, "cmdList": []interface{}{
		nil, map[string]interface{}{"action": -50.0, "id": 5345.0, "level": 1.0, "t": "53"},
	}}}
	if _, err := service.RegisterArenaEntry(context.Background(), 1, keepTeamName, conf); err != nil {
		t.Fatal(err)
	}
	battle, _, err := service.Fight(context.Background(), 1, 2)
	if err != nil {
		t.Fatal(err)
	}
	if len(stage.home) != 1 || stage.home[0].Place != 5 || !reflect.DeepEqual(stage.home[0].Orders, []domainpetarena.Order{{Skill: 5345, Target: 53}}) {
		t.Fatalf("own team: %+v", stage.home)
	}
	if len(stage.away) != 1 || len(stage.away[0].Orders) != 0 {
		t.Fatalf("other team: %+v", stage.away)
	}
	if battle.Film == nil || battle.WinnerID == nil || *battle.WinnerID != 1 {
		t.Fatalf("battle: %+v", battle)
	}
}
