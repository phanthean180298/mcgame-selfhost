package ranking

import (
	"context"
	"testing"

	appranking "mcgame-server/internal/application/ranking"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

type fakeStore struct{}

func (fakeStore) Board(_ context.Context, _ string, _ int) ([]appranking.Entry, error) {
	return []appranking.Entry{{CharacterID: 3, Name: "An", Value: 12}}, nil
}

func TestRankGet_ReturnsAListTheGridCanShow(t *testing.T) {
	service := appranking.NewService(fakeStore{}, zap.NewNop())
	if err := service.Refresh(context.Background()); err != nil {
		t.Fatal(err)
	}
	h := NewHandler(service, zap.NewNop())
	ctx := &rtmp.RPCContext{Context: context.Background(), CharacterID: "3"}
	for category, want := range map[string]int{"exp": 1, "totalBp": 0} {
		got, err := h.RankGet(ctx, []interface{}{category})
		if err != nil {
			t.Fatal(err)
		}
		answer := got.(map[string]interface{})
		rows := answer["data"].([]interface{})
		if answer["name"] != category || len(rows) != want {
			t.Fatalf("%s: %v", category, answer)
		}
		if want == 1 && rows[0].(map[string]interface{})["value"] != float64(12) {
			t.Fatalf("row %v", rows[0])
		}
	}
	if _, err := h.RankGet(ctx, []interface{}{"password"}); err == nil {
		t.Fatal("an unknown board was accepted")
	}
}
