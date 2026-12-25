package donate

import (
	"math"
	"testing"
	"time"

	appdonate "mcgame-server/internal/application/donate"
	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"
	"mcgame-server/internal/presentation/rtmp/handlers/stub"

	"go.uber.org/zap"
	"go.uber.org/zap/zapcore"
	"go.uber.org/zap/zaptest/observer"
)

func TestIntegerAt_AcceptsOnlyWholePositiveNumbers(t *testing.T) {
	if got, ok := integerAt([]interface{}{float64(5)}, 0); !ok || got != 5 {
		t.Fatalf("5 was read as %d, %v", got, ok)
	}
	for _, bad := range []interface{}{0.0, -1.0, 1.5, math.NaN(), math.Inf(1), 1e300, "5", nil} {
		if _, ok := integerAt([]interface{}{bad}, 0); ok {
			t.Errorf("%v was accepted", bad)
		}
	}
	if _, ok := integerAt(nil, 0); ok {
		t.Error("a missing argument was accepted")
	}
}

func TestRequestAt_KeepsTheClientsIdAndMakesOneForTheOldClient(t *testing.T) {
	if got := requestAt([]interface{}{1.0, 0.0, "request-1"}, 2); got != "request-1" {
		t.Fatalf("got %q", got)
	}
	if first, second := requestAt(nil, 2), requestAt(nil, 2); len(first) != 36 || first == second {
		t.Fatalf("made %q and %q", first, second)
	}
	if got := requestAt([]interface{}{1.0, 0.0, 7.0}, 2); got != "" {
		t.Fatalf("a number became %q", got)
	}
}

func TestToState_UsesTheTableNumbersOfTheClient(t *testing.T) {
	ends := time.UnixMilli(1000)
	state := toState(&appdonate.State{Goods: []appdonate.Good{
		{ID: 1, ItemType: item.ItemTypeEquipment, EndsAt: &ends}, {ID: 2, ItemType: item.ItemTypeConsumable},
	}})
	goods := state["goods"].([]interface{})
	first, second := goods[0].(map[string]interface{}), goods[1].(map[string]interface{})
	if first["itemType"] != 19.0 || second["itemType"] != 29.0 || first["endsAt"] != 1000.0 || second["endsAt"] != 0.0 {
		t.Fatalf("%v %v", first, second)
	}
}

func TestRegisterHandlers_TheEmptyAnswersDoNotReplaceTheDonateCalls(t *testing.T) {
	core, logs := observer.New(zapcore.WarnLevel)
	dispatcher := rtmp.NewRPCDispatcher(zap.New(core))
	NewHandler(nil, nil, zap.NewNop()).RegisterHandlers(dispatcher)
	stub.NewHandler(zap.NewNop()).RegisterHandlers(dispatcher)
	for _, entry := range logs.FilterMessageSnippet("registered twice").All() {
		t.Error(entry.ContextMap()["method"])
	}
}

func TestBuy_NeedsARequestId(t *testing.T) {
	if len([]interface{}{1.0, 1.0, 30.0}) >= buyArguments {
		t.Fatal("a purchase without a request id would be paid twice when it is sent again")
	}
}
