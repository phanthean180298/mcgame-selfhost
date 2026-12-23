package adminhttp

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"go.uber.org/zap"

	"mcgame-server/internal/infrastructure/config"
)

const testSecret = "0123456789abcdef0123456789abcdef"

func newAuthTestServer(secret string) http.Handler {
	s := &Server{
		config:          config.AdminHTTPConfig{Secret: secret},
		logger:          zap.NewNop(),
		sessionProvider: &fakeBroadcaster{},
	}
	return s.handler()
}

func TestAdminRoutesRequireSecret(t *testing.T) {
	paths := []string{
		"/api/admin/players/sessions",
		"/api/admin/players/send-item",
		"/api/admin/players/action",
		"/api/admin/activities/broadcast",
		"/api/admin/unknown",
	}
	headers := map[string]http.Header{
		"no header":    {},
		"wrong secret": {"X-Admin-Secret": {"wrong"}},
		"wrong bearer": {"Authorization": {"Bearer wrong"}},
		"basic scheme": {"Authorization": {"Basic " + testSecret}},
	}
	handler := newAuthTestServer(testSecret)
	for _, path := range paths {
		for name, header := range headers {
			t.Run(path+" "+name, func(t *testing.T) {
				req := httptest.NewRequest(http.MethodGet, path, nil)
				req.Header = header
				rec := httptest.NewRecorder()
				handler.ServeHTTP(rec, req)
				if rec.Code != http.StatusUnauthorized {
					t.Fatalf("status = %d, want 401", rec.Code)
				}
			})
		}
	}
}

func TestAdminRoutesAcceptSecret(t *testing.T) {
	handler := newAuthTestServer(testSecret)
	for _, header := range []http.Header{
		{"X-Admin-Secret": {testSecret}},
		{"Authorization": {"Bearer " + testSecret}},
	} {
		req := httptest.NewRequest(http.MethodGet, "/api/admin/players/sessions", nil)
		req.Header = header
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want 200", rec.Code)
		}
	}
}

func TestHealthIsOpen(t *testing.T) {
	rec := httptest.NewRecorder()
	newAuthTestServer(testSecret).ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/health", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200", rec.Code)
	}
}

func TestStartRefusesWeakSecret(t *testing.T) {
	for _, secret := range []string{"", "admin", "                    ", "short"} {
		s := &Server{config: config.AdminHTTPConfig{Host: "127.0.0.1", Secret: secret}, logger: zap.NewNop()}
		if err := s.Start(); err == nil {
			t.Fatalf("Start with secret %q did not fail", secret)
		}
	}
}
