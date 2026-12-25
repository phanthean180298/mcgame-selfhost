package adminhttp

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"go.uber.org/zap"
)

type fakeRankings struct{ err error }

func (f fakeRankings) Refresh(context.Context) error { return f.err }

func TestRefreshRankings_SaysOKOnlyWhenTheBoardsWereRead(t *testing.T) {
	for name, tc := range map[string]struct {
		method   string
		rankings RankingRefresher
		code     int
	}{
		"done":    {http.MethodPost, fakeRankings{}, http.StatusOK},
		"failed":  {http.MethodPost, fakeRankings{errors.New("down")}, http.StatusInternalServerError},
		"missing": {http.MethodPost, nil, http.StatusServiceUnavailable},
		"read":    {http.MethodGet, fakeRankings{}, http.StatusMethodNotAllowed},
	} {
		server := &Server{logger: zap.NewNop(), rankings: tc.rankings}
		response := httptest.NewRecorder()
		server.handleRefreshRankings(response, httptest.NewRequest(tc.method, "/", nil))
		if response.Code != tc.code {
			t.Errorf("%s: %d, want %d", name, response.Code, tc.code)
		}
	}
}
