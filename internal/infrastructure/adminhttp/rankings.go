// Reads the ranking boards again at once, for the button on the dashboard. The boards players see are
// kept in memory for ten minutes, so a character just hidden would stay on them until then.
package adminhttp

import (
	"context"
	"net/http"

	"go.uber.org/zap"
)

type RankingRefresher interface {
	Refresh(ctx context.Context) error
}

func (s *Server) SetRankings(rankings RankingRefresher) { s.rankings = rankings }

func (s *Server) handleRefreshRankings(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	if s.rankings == nil {
		s.writeJSON(w, http.StatusServiceUnavailable, adminErrorResponse{OK: false, Message: "rankings are not available"})
		return
	}
	if err := s.rankings.Refresh(r.Context()); err != nil {
		s.logger.Error("rankings not refreshed", zap.Error(err))
		s.writeJSON(w, http.StatusInternalServerError, adminErrorResponse{OK: false, Message: "failed to refresh the rankings"})
		return
	}
	s.writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}
