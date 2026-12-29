package ranking

import (
	"context"
	"testing"

	appranking "mcgame-server/internal/application/ranking"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

func TestGetNineBossRank_ShowsOnlyFloorsReallyBeaten(t *testing.T) {
	service := appranking.NewService(fakeStore{}, zap.NewNop())
	if err := service.Refresh(context.Background()); err != nil {
		t.Fatal(err)
	}
	h := NewHandler(service, zap.NewNop())
	got, err := h.GetNineBossRank(&rtmp.RPCContext{Context: context.Background(), CharacterID: "3"}, nil)
	if err != nil {
		t.Fatal(err)
	}
	boards := got.([]interface{})
	here := boards[thisServer].(map[string]interface{})["rankObj"].(map[string]interface{})
	all := boards[allServers].(map[string]interface{})["rankObj"].(map[string]interface{})
	if len(here) != 1 || len(all) != 0 {
		t.Fatalf("here %v, all %v", here, all)
	}
	if first := here["1"].(map[string]interface{}); first["name"] != "An" || first["bossIndex"] != 12 || first["rank"] != 1 {
		t.Fatalf("first %v", first)
	}
	if _, err := h.GetNineBossRank(&rtmp.RPCContext{Context: context.Background()}, nil); err == nil {
		t.Fatal("answered without a character")
	}
}
