// GM audit for the admin API. Every request that can change something is logged before it runs and
// refused when the log cannot be written. The player is flushed before and after, so the ledger
// shows the GM's change under the GM's name and not under a periodic save.
package adminhttp

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"strings"
	"time"

	"go.uber.org/zap"

	"mcgame-server/internal/domain/audit"
)

const (
	maxAdminBodyBytes = 1 << 20
	maxActorLength    = 200
	gmLogTimeout      = 5 * time.Second
	unknownActor      = "unknown"
)

var readOnlyActions = map[string]bool{
	"get_inventory":      true,
	"get_pets":           true,
	"player_detail":      true,
	"get_feature_states": true,
	"get_relationships":  true,
}

type auditedBody struct {
	Action   string `json:"action"`
	TargetID int64  `json:"targetId"`
	PlayerID int64  `json:"playerId"`
	Reason   string `json:"reason"`
}

type statusRecorder struct {
	http.ResponseWriter
	status int
}

func (r *statusRecorder) WriteHeader(status int) {
	r.status = status
	r.ResponseWriter.WriteHeader(status)
}

func (s *Server) SetGMLog(gmLog audit.GMLog) {
	s.gmLog = gmLog
}

func adminActor(r *http.Request) string {
	actor := strings.TrimSpace(r.Header.Get("X-Admin-User"))
	if actor == "" {
		return unknownActor
	}
	if len(actor) > maxActorLength {
		return strings.ToValidUTF8(actor[:maxActorLength], "")
	}
	return actor
}

func (s *Server) audited(fixedAction string, next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			next(w, r)
			return
		}
		raw, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxAdminBodyBytes))
		if err != nil {
			s.writeJSON(w, http.StatusBadRequest, adminErrorResponse{OK: false, Message: "invalid request body"})
			return
		}
		r.Body = io.NopCloser(bytes.NewReader(raw))

		var body auditedBody
		if err := json.Unmarshal(raw, &body); err != nil {
			s.writeJSON(w, http.StatusBadRequest, adminErrorResponse{OK: false, Message: "invalid JSON body"})
			return
		}
		action := gmActionOf(fixedAction, body, raw, adminActor(r))
		if readOnlyActions[action.Action] {
			next(w, r)
			return
		}
		s.runAudited(w, r, action, next)
	}
}

func gmActionOf(fixedAction string, body auditedBody, raw []byte, actor string) audit.GMAction {
	action := audit.GMAction{
		Actor:    actor,
		Source:   audit.SourceDashboard,
		Action:   body.Action,
		TargetID: body.TargetID,
		Payload:  raw,
		Reason:   body.Reason,
	}
	if fixedAction != "" {
		action.Action = fixedAction
	}
	if action.TargetID == 0 {
		action.TargetID = body.PlayerID
	}
	return action
}

func (s *Server) runAudited(w http.ResponseWriter, r *http.Request, action audit.GMAction, next http.HandlerFunc) {
	if s.gmLog == nil {
		s.writeJSON(w, http.StatusServiceUnavailable, adminErrorResponse{OK: false, Message: "gm log is not available"})
		return
	}
	beginCtx, cancel := context.WithTimeout(r.Context(), gmLogTimeout)
	defer cancel()
	id, err := s.gmLog.Begin(beginCtx, action)
	if err != nil {
		s.logger.Error("admin action refused: gm log failed", zap.String("action", action.Action), zap.Error(err))
		s.writeJSON(w, http.StatusServiceUnavailable, adminErrorResponse{OK: false, Message: "gm log is not available"})
		return
	}

	s.saveAndFlush(r.Context(), action.TargetID)
	ctx := audit.WithReason(r.Context(), action.LedgerReason())
	recorder := &statusRecorder{ResponseWriter: w, status: http.StatusOK}
	next(recorder, r.WithContext(ctx))
	s.saveAndFlush(ctx, action.TargetID)

	finishCtx, cancelFinish := context.WithTimeout(context.WithoutCancel(ctx), gmLogTimeout)
	defer cancelFinish()
	if err := s.gmLog.Finish(finishCtx, id, recorder.status < http.StatusBadRequest); err != nil {
		s.logger.Error("gm log outcome not stored", zap.Int64("gm_log_id", id), zap.Error(err))
	}
}
