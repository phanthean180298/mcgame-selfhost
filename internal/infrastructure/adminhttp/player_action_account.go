// Account actions on a player: ban, unban, and giving back a deleted item from the item ledger.
// A ban closes every open connection of the account at once. An item is restored only while the
// player is out of the game, because a loaded player's items live in the server's memory.
package adminhttp

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"
	"go.uber.org/zap"

	domainauth "mcgame-server/internal/domain/auth"
	"mcgame-server/internal/domain/character"
)

const maxBanHours = 24 * 365 * 10

var ErrRestoreRefused = errors.New("item cannot be restored")

type AccountStore interface {
	FindByID(ctx context.Context, id uuid.UUID) (*domainauth.Account, error)
	Update(ctx context.Context, account *domainauth.Account) error
}

type AccountKicker interface {
	ForceDisconnectAccount(accountID string, excludeConnID uint32) int
}

type ItemRestorer interface {
	RestoreDeletedItem(ctx context.Context, ledgerID, characterID int64) (int64, error)
}

type banPayload struct {
	Hours int `json:"hours"`
}

type restoreItemPayload struct {
	LedgerID int64 `json:"ledgerId"`
}

func (s *Server) SetAccountTools(accounts AccountStore, kicker AccountKicker, restorer ItemRestorer) {
	s.accounts = accounts
	s.accountKicker = kicker
	s.itemRestorer = restorer
}

func (s *Server) executeBan(w http.ResponseWriter, ctx context.Context, char *character.Character, raw json.RawMessage, reason string) {
	var payload banPayload
	reason = strings.TrimSpace(reason)
	if err := json.Unmarshal(raw, &payload); err != nil || reason == "" || payload.Hours < 0 || payload.Hours > maxBanHours {
		s.writeJSON(w, http.StatusBadRequest, adminErrorResponse{OK: false, Message: "a ban needs a reason and hours from 0 (permanent) to 87600"})
		return
	}
	s.changeAccount(w, ctx, "ban_account", char, func(account *domainauth.Account) {
		if payload.Hours == 0 {
			account.Ban(reason, nil)
			return
		}
		duration := time.Duration(payload.Hours) * time.Hour
		account.Ban(reason, &duration)
	})
}

func (s *Server) executeUnban(w http.ResponseWriter, ctx context.Context, char *character.Character) {
	s.changeAccount(w, ctx, "unban_account", char, func(account *domainauth.Account) { account.Unban() })
}

func (s *Server) changeAccount(w http.ResponseWriter, ctx context.Context, action string, char *character.Character, change func(*domainauth.Account)) {
	if s.accounts == nil || s.accountKicker == nil {
		s.writeJSON(w, http.StatusServiceUnavailable, adminErrorResponse{OK: false, Message: "accounts are not available"})
		return
	}
	account, err := s.accounts.FindByID(ctx, char.AccountID)
	if err != nil {
		s.failAction(w, action, char.ID, err)
		return
	}
	updated := *account
	change(&updated)
	if err := s.accounts.Update(ctx, &updated); err != nil {
		s.failAction(w, action, char.ID, err)
		return
	}
	status := "account can sign in again"
	if updated.IsBannedNow() {
		s.accountKicker.ForceDisconnectAccount(account.ID.String(), 0)
		status = "account banned and disconnected"
	}
	s.writeJSON(w, http.StatusOK, adminActionResponse{
		OK: true, Action: action, TargetID: char.ID, StatusMessage: status, Data: banState(&updated),
	})
}

func (s *Server) executeRestoreItem(w http.ResponseWriter, ctx context.Context, char *character.Character, raw json.RawMessage) {
	var payload restoreItemPayload
	if err := json.Unmarshal(raw, &payload); err != nil || payload.LedgerID <= 0 {
		s.writeJSON(w, http.StatusBadRequest, adminErrorResponse{OK: false, Message: "ledgerId must be greater than 0"})
		return
	}
	if s.itemRestorer == nil || s.hotStateProvider == nil {
		s.writeJSON(w, http.StatusServiceUnavailable, adminErrorResponse{OK: false, Message: "item restore is not available"})
		return
	}
	if s.getConnection(char.ID) != nil || s.hotStateProvider.IsLoaded(char.ID) {
		s.writeJSON(w, http.StatusConflict, adminErrorResponse{OK: false, Message: "the player must leave the game first"})
		return
	}
	itemID, err := s.itemRestorer.RestoreDeletedItem(ctx, payload.LedgerID, char.ID)
	if errors.Is(err, ErrRestoreRefused) {
		s.writeJSON(w, http.StatusConflict, adminErrorResponse{OK: false, Message: err.Error()})
		return
	}
	if err != nil {
		s.failAction(w, "restore_item", char.ID, err)
		return
	}
	s.writeJSON(w, http.StatusOK, adminActionResponse{
		OK: true, Action: "restore_item", TargetID: char.ID, StatusMessage: "item is back in the bag",
		Data: map[string]int64{"itemId": itemID},
	})
}

func (s *Server) failAction(w http.ResponseWriter, action string, charID int64, err error) {
	s.logger.Error("admin action failed", zap.String("action", action), zap.Int64("character_id", charID), zap.Error(err))
	s.writeJSON(w, http.StatusInternalServerError, adminErrorResponse{OK: false, Message: "the action failed, nothing was changed"})
}

func banState(account *domainauth.Account) map[string]interface{} {
	state := map[string]interface{}{"banned": account.IsBannedNow()}
	if account.IsBannedNow() {
		state["reason"] = account.BanReason
		if account.BanExpiry != nil {
			state["until"] = account.BanExpiry.UTC().Format(time.RFC3339)
		}
	}
	return state
}
