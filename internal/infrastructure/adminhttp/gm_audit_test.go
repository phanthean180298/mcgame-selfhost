// Tests that no admin change runs without a log row.
package adminhttp

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"go.uber.org/zap"

	"mcgame-server/internal/domain/audit"
)

type fakeGMLog struct {
	actions  []audit.GMAction
	outcomes []bool
	err      error
}

func (f *fakeGMLog) Begin(_ context.Context, action audit.GMAction) (int64, error) {
	if f.err != nil {
		return 0, f.err
	}
	f.actions = append(f.actions, action)
	return int64(len(f.actions)), nil
}

func (f *fakeGMLog) Finish(_ context.Context, _ int64, succeeded bool) error {
	f.outcomes = append(f.outcomes, succeeded)
	return nil
}

func runAuditedRequest(gmLog audit.GMLog, body string, status int) (*httptest.ResponseRecorder, string, bool) {
	server := &Server{logger: zap.NewNop(), gmLog: gmLog}
	reason, ran := "", false
	handler := server.audited("", func(w http.ResponseWriter, r *http.Request) {
		reason, ran = audit.Reason(r.Context()), true
		w.WriteHeader(status)
	})
	request := httptest.NewRequest(http.MethodPost, "/", strings.NewReader(body))
	request.Header.Set("X-Admin-User", "gm@example.test")
	response := httptest.NewRecorder()
	handler(response, request)
	return response, reason, ran
}

func TestAudited_LogsActorTargetReasonAndOutcome(t *testing.T) {
	for _, tc := range []struct {
		status    int
		succeeded bool
	}{{http.StatusOK, true}, {http.StatusInternalServerError, false}} {
		gmLog := &fakeGMLog{}
		_, reason, _ := runAuditedRequest(gmLog, `{"action":"set_currency","targetId":7,"reason":"refund"}`, tc.status)

		if len(gmLog.actions) != 1 {
			t.Fatalf("log rows = %d, want 1", len(gmLog.actions))
		}
		got := gmLog.actions[0]
		if got.Actor != "gm@example.test" || got.TargetID != 7 || got.Reason != "refund" || got.Action != "set_currency" {
			t.Fatalf("logged %+v", got)
		}
		if reason != "gm:gm@example.test:set_currency" {
			t.Fatalf("ledger reason = %q", reason)
		}
		if len(gmLog.outcomes) != 1 || gmLog.outcomes[0] != tc.succeeded {
			t.Fatalf("outcomes = %v, want %v", gmLog.outcomes, tc.succeeded)
		}
	}
}

func TestAudited_RefusesChangeWhenLogFails(t *testing.T) {
	for name, gmLog := range map[string]audit.GMLog{"failing": &fakeGMLog{err: errors.New("down")}, "missing": nil} {
		response, _, ran := runAuditedRequest(gmLog, `{"action":"set_currency","targetId":7}`, http.StatusOK)
		if ran || response.Code != http.StatusServiceUnavailable {
			t.Fatalf("%s log: ran=%v code=%d", name, ran, response.Code)
		}
	}
}

func TestAudited_DoesNotLogReads(t *testing.T) {
	gmLog := &fakeGMLog{}
	if _, _, ran := runAuditedRequest(gmLog, `{"action":"get_inventory","targetId":7}`, http.StatusOK); !ran || len(gmLog.actions) != 0 {
		t.Fatalf("ran=%v rows=%d", ran, len(gmLog.actions))
	}
}
