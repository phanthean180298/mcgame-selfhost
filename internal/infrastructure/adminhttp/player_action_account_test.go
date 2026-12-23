// Tests for ban, unban and item restore.
package adminhttp

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/google/uuid"
	"go.uber.org/zap"

	domainauth "mcgame-server/internal/domain/auth"
	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/cache"
)

type accountTools struct {
	account  domainauth.Account
	kicked   int
	loaded   bool
	restored int
	err      error
}

func (a *accountTools) FindByID(context.Context, uuid.UUID) (*domainauth.Account, error) {
	account := a.account
	return &account, nil
}

func (a *accountTools) Update(_ context.Context, account *domainauth.Account) error {
	a.account = *account
	return a.err
}

func (a *accountTools) ForceDisconnectAccount(string, uint32) int {
	a.kicked++
	return 1
}

func (a *accountTools) RestoreDeletedItem(context.Context, int64, int64) (int64, error) {
	a.restored++
	return 99, a.err
}

func (a *accountTools) GetHotState(int64) *cache.PlayerHotState { return nil }

func (a *accountTools) IsLoaded(int64) bool { return a.loaded }

func runAccountAction(tools *accountTools, run func(s *Server, w http.ResponseWriter, char *character.Character)) int {
	server := &Server{logger: zap.NewNop(), hotStateProvider: tools}
	server.SetAccountTools(tools, tools, tools)
	response := httptest.NewRecorder()
	run(server, response, &character.Character{ID: 7})
	return response.Code
}

func ban(payload, reason string) func(*Server, http.ResponseWriter, *character.Character) {
	return func(s *Server, w http.ResponseWriter, char *character.Character) {
		s.executeBan(w, context.Background(), char, json.RawMessage(payload), reason)
	}
}

func restore(s *Server, w http.ResponseWriter, char *character.Character) {
	s.executeRestoreItem(w, context.Background(), char, json.RawMessage(`{"ledgerId":3}`))
}

func TestBan_DisconnectsAndUnbanLifts(t *testing.T) {
	tools := &accountTools{}
	if code := runAccountAction(tools, ban(`{"hours":24}`, "gian lận")); code != http.StatusOK {
		t.Fatalf("code = %d", code)
	}
	if !tools.account.IsBannedNow() || tools.account.BanExpiry == nil || tools.kicked != 1 {
		t.Fatalf("account = %+v, kicked = %d", tools.account, tools.kicked)
	}
	runAccountAction(tools, func(s *Server, w http.ResponseWriter, char *character.Character) {
		s.executeUnban(w, context.Background(), char)
	})
	if tools.account.IsBannedNow() || tools.kicked != 1 {
		t.Fatal("unban must lift the ban and not disconnect")
	}
}

func TestBan_RefusesBadPayload(t *testing.T) {
	for payload, reason := range map[string]string{``: "x", `{"hours":1}`: " ", `{"hours":-1}`: "x", `{"hours":99999999}`: "x"} {
		tools := &accountTools{}
		if code := runAccountAction(tools, ban(payload, reason)); code != http.StatusBadRequest || tools.account.IsBanned {
			t.Fatalf("payload %q: code = %d", payload, code)
		}
	}
}

func TestRestore_OnlyWhileThePlayerIsOut(t *testing.T) {
	tools := &accountTools{loaded: true}
	if code := runAccountAction(tools, restore); code != http.StatusConflict || tools.restored != 0 {
		t.Fatalf("loaded player: code = %d, restored = %d", code, tools.restored)
	}
	tools = &accountTools{}
	if code := runAccountAction(tools, restore); code != http.StatusOK || tools.restored != 1 {
		t.Fatalf("code = %d, restored = %d", code, tools.restored)
	}
	for err, want := range map[error]int{ErrRestoreRefused: http.StatusConflict, errors.New("down"): http.StatusInternalServerError} {
		if code := runAccountAction(&accountTools{err: err}, restore); code != want {
			t.Fatalf("%v: code = %d, want %d", err, code, want)
		}
	}
}
