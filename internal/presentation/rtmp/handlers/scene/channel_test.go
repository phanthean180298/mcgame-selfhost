package scene

import (
	"context"
	"encoding/json"
	"testing"

	"mcgame-server/internal/gamedata/models"
	infrartmp "mcgame-server/internal/infrastructure/rtmp"
)

type stubLines []map[string]interface{}

func (s stubLines) GetLineList(context.Context) ([]map[string]interface{}, error) { return s, nil }

func channelHandler(t *testing.T, mapID int) (*Handler, *infrartmp.RPCContext) {
	t.Helper()
	h, conn, _ := createTestSceneHandler(t, mapID, mapID)
	copyMap := models.MapTemplate{ID: 45, CopyFlag: 3}
	if err := h.gameData.GetCache().LoadTable(models.TableMap, []json.RawMessage{mustJSON(t, copyMap)}); err != nil {
		t.Fatal(err)
	}
	h.sceneManager = infrartmp.NewSceneManager()
	h.SetLineListProvider(stubLines{
		{"id": 0, "clients": 1, "max": 10, "status": 10},
		{"id": 1, "clients": 1, "max": 10, "status": 10},
		{"id": 2, "clients": 10, "max": 10, "status": 10},
		{"id": 3, "clients": 0, "max": 10, "status": 20},
	})
	conn.SetSceneInfo(mapID, 1)
	h.sceneManager.AddToScene(0, mapID, conn)
	return h, &infrartmp.RPCContext{Context: context.Background(), CharacterID: "1", Connection: conn}
}

func TestChangeLine_MovesOnlyToAnOpenLineWithRoom(t *testing.T) {
	for wanted, end := range map[float64]int{0: 0, 1: 1, 2: 0, 3: 0, 9: 0} {
		h, ctx := channelHandler(t, 100)
		_, _ = h.ChangeLine(ctx, []interface{}{wanted})
		if got := ctx.Connection.GetChannelID(); got != end {
			t.Errorf("line %v: ended on %d, want %d", wanted, got, end)
		}
		if h.sceneManager.GetScenePlayerCount(end, 100) != 1 || h.sceneManager.GetScenePlayerCount(1-min(end, 1), 100) != 0 {
			t.Errorf("line %v: the player stands in the wrong scene", wanted)
		}
	}
}

func TestChangeLine_LeavesACopyMapForTheTown(t *testing.T) {
	h, ctx := channelHandler(t, 45)
	if own, _ := h.InInstanceMap(ctx, nil); own != true {
		t.Fatal("a copy map must warn")
	}
	_, _ = h.ChangeLine(ctx, []interface{}{float64(1)})
	if mapID, _ := ctx.Connection.GetSceneInfo(); mapID != townMapID {
		t.Fatalf("ended on map %d", mapID)
	}
}

func TestChangeLine_RefusesBrokenNumbers(t *testing.T) {
	h, ctx := channelHandler(t, 100)
	for _, args := range [][]interface{}{nil, {"1"}, {0.5}} {
		if _, err := h.ChangeLine(ctx, args); err == nil {
			t.Errorf("%v was taken", args)
		}
	}
}

type stubChains []int64

func (s *stubChains) ForgetChain(charID int64) { *s = append(*s, charID) }

func TestChangeLine_ForgetsTheElementChainOnlyWhenTheLineChanges(t *testing.T) {
	for wanted, forgotten := range map[float64]int{1: 1, 0: 0, 2: 0} {
		h, ctx := channelHandler(t, 100)
		chains := &stubChains{}
		h.SetChainForgetter(chains)
		_, _ = h.ChangeLine(ctx, []interface{}{wanted})
		if len(*chains) != forgotten {
			t.Errorf("line %v: forgotten %d times, want %d", wanted, len(*chains), forgotten)
		}
	}
}

func TestChangeLine_LeavesTheGroupBeforeTheChange(t *testing.T) {
	for wanted, times := range map[float64]int{1: 1, 0: 0, 2: 0, 3: 0} {
		h, ctx := channelHandler(t, 100)
		left := 0
		h.SetGroupLeaver(func(_ context.Context, charID int64) error {
			if charID != 1 || ctx.Connection.GetChannelID() != 0 {
				t.Errorf("line %v: left too late or for %d", wanted, charID)
			}
			left++
			return nil
		})
		_, _ = h.ChangeLine(ctx, []interface{}{wanted})
		if left != times {
			t.Errorf("line %v: left %d times, want %d", wanted, left, times)
		}
	}
}
