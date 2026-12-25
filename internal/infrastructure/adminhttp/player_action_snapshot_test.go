// Tests for the answers of the admin API when a character goes back to a copy.
package adminhttp

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"go.uber.org/zap"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/cache"
)

type copyTools struct {
	inGame bool
	err    error
	calls  []string
}

func (c *copyTools) Restore(context.Context, int64, int64) error {
	c.calls = append(c.calls, "all")
	return c.err
}

func (c *copyTools) RestoreItem(context.Context, int64, int64, int64) (int64, error) {
	c.calls = append(c.calls, "item")
	return 1, c.err
}

func (c *copyTools) RunWhileOut(ctx context.Context, _ int64, work func(context.Context) error) error {
	if c.inGame {
		return cache.ErrPlayerInGame
	}
	return work(ctx)
}

func TestRestoreSnapshot_Answers(t *testing.T) {
	for name, test := range map[string]struct {
		tools   copyTools
		payload string
		oneItem bool
		code    int
		calls   int
	}{
		"everything":       {payload: `{"snapshotId":4}`, code: http.StatusOK, calls: 1},
		"one item":         {payload: `{"snapshotId":4,"itemId":9}`, oneItem: true, code: http.StatusOK, calls: 1},
		"no copy named":    {payload: `{}`, code: http.StatusBadRequest},
		"no item named":    {payload: `{"snapshotId":4}`, oneItem: true, code: http.StatusBadRequest},
		"player in game":   {tools: copyTools{inGame: true}, payload: `{"snapshotId":4}`, code: http.StatusConflict},
		"database refuses": {tools: copyTools{err: ErrRestoreRefused}, payload: `{"snapshotId":4}`, code: http.StatusConflict, calls: 1},
		"database is down": {tools: copyTools{err: errors.New("down")}, payload: `{"snapshotId":4}`, code: http.StatusInternalServerError, calls: 1},
	} {
		tools := test.tools
		server := &Server{logger: zap.NewNop()}
		server.SetSnapshotTools(&tools, &tools)
		response := httptest.NewRecorder()
		server.executeRestoreSnapshot(response, context.Background(), &character.Character{ID: 7}, json.RawMessage(test.payload), test.oneItem)
		if response.Code != test.code || len(tools.calls) != test.calls {
			t.Fatalf("%s: code %d, calls %v", name, response.Code, tools.calls)
		}
	}
}
