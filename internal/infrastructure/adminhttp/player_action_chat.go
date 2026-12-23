// Chat mute of a player's account, and answers to support requests.
package adminhttp

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"

	"go.uber.org/zap"

	"mcgame-server/internal/application/moderation"
	"mcgame-server/internal/application/support"
	"mcgame-server/internal/domain/character"
)

const maxMuteHours = 24 * 365

type ChatMuter interface {
	ActiveMute(ctx context.Context, accountID string) (*moderation.Mute, error)
	Mute(ctx context.Context, accountID string, length time.Duration, reason, actor string) error
	Unmute(ctx context.Context, accountID string) error
}

type SupportDesk interface {
	Answer(ctx context.Context, requestID int64, answer, actor string) error
}

type answerSupportRequest struct {
	ID     int64  `json:"id"`
	Answer string `json:"answer"`
}

func (s *Server) SetChatTools(muter ChatMuter, desk SupportDesk) {
	s.chatMuter = muter
	s.supportDesk = desk
}

func (s *Server) executeMute(w http.ResponseWriter, r *http.Request, char *character.Character, raw json.RawMessage, reason string) {
	var payload banPayload
	reason = strings.TrimSpace(reason)
	if err := json.Unmarshal(raw, &payload); err != nil || reason == "" || payload.Hours < 1 || payload.Hours > maxMuteHours {
		s.writeJSON(w, http.StatusBadRequest, adminErrorResponse{OK: false, Message: "a mute needs a reason and hours from 1 to 8760"})
		return
	}
	s.changeMute(w, r.Context(), "mute_chat", char, func(ctx context.Context, account string) error {
		return s.chatMuter.Mute(ctx, account, time.Duration(payload.Hours)*time.Hour, reason, adminActor(r))
	})
}

func (s *Server) executeUnmute(w http.ResponseWriter, r *http.Request, char *character.Character) {
	s.changeMute(w, r.Context(), "unmute_chat", char, func(ctx context.Context, account string) error {
		return s.chatMuter.Unmute(ctx, account)
	})
}

func (s *Server) changeMute(w http.ResponseWriter, ctx context.Context, action string, char *character.Character, change func(context.Context, string) error) {
	if s.chatMuter == nil {
		s.writeJSON(w, http.StatusServiceUnavailable, adminErrorResponse{OK: false, Message: "chat mute is not available"})
		return
	}
	if err := change(ctx, char.AccountID.String()); err != nil {
		s.failAction(w, action, char.ID, err)
		return
	}
	s.writeJSON(w, http.StatusOK, adminActionResponse{
		OK: true, Action: action, TargetID: char.ID, StatusMessage: "chat access changed", Data: s.muteState(ctx, char),
	})
}

func (s *Server) muteState(ctx context.Context, char *character.Character) map[string]interface{} {
	mute, err := s.chatMuter.ActiveMute(ctx, char.AccountID.String())
	if err != nil {
		s.logger.Warn("chat mute not read", zap.Int64("character_id", char.ID), zap.Error(err))
	}
	if mute == nil {
		return map[string]interface{}{"muted": false}
	}
	return map[string]interface{}{"muted": true, "reason": mute.Reason, "until": mute.Until.Format(time.RFC3339)}
}

func (s *Server) handleAnswerSupport(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	var req answerSupportRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.ID <= 0 {
		s.writeJSON(w, http.StatusBadRequest, adminErrorResponse{OK: false, Message: "a request id and an answer are needed"})
		return
	}
	if s.supportDesk == nil {
		s.writeJSON(w, http.StatusServiceUnavailable, adminErrorResponse{OK: false, Message: "support is not available"})
		return
	}
	err := s.supportDesk.Answer(r.Context(), req.ID, req.Answer, adminActor(r))
	switch {
	case err == nil:
		s.writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
	case errors.Is(err, support.ErrEmpty):
		s.writeJSON(w, http.StatusBadRequest, adminErrorResponse{OK: false, Message: "the answer needs 1 to 500 characters"})
	case errors.Is(err, support.ErrGone):
		s.writeJSON(w, http.StatusNotFound, adminErrorResponse{OK: false, Message: err.Error()})
	case errors.Is(err, support.ErrAnswered):
		s.writeJSON(w, http.StatusConflict, adminErrorResponse{OK: false, Message: err.Error()})
	default:
		s.logger.Error("support answer not stored", zap.Int64("request_id", req.ID), zap.Error(err))
		s.writeJSON(w, http.StatusInternalServerError, adminErrorResponse{OK: false, Message: "failed to store the answer"})
	}
}
