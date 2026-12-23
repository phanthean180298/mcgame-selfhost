package main

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"
)

func TestAlerts_ReportOnceAndTellTheEnd(t *testing.T) {
	a := newAlerts()
	steps := []struct {
		problems []string
		want     int
	}{{[]string{"redis"}, 0}, {[]string{"redis"}, 1}, {[]string{"redis"}, 0}, {nil, 1}, {nil, 0}, {[]string{"redis"}, 0}, {nil, 0}}
	for i, step := range steps {
		if got := a.update(step.problems); len(got) != step.want {
			t.Fatalf("step %d: %v", i, got)
		}
	}
	a.retry("again")
	if got := a.update(nil); !slices.Equal(got, []string{"again"}) {
		t.Fatalf("undelivered message: %v", got)
	}
}

func TestProblems(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusServiceUnavailable)
		_, _ = io.WriteString(w, `{"ok":false,"checks":{"database":true,"redis":false,"saves":false}}`)
	}))
	defer server.Close()
	stamp := filepath.Join(t.TempDir(), "last_ok")
	if err := os.WriteFile(stamp, nil, 0o600); err != nil {
		t.Fatal(err)
	}
	if got := newWatch(server.URL, stamp).problems(context.Background()); !slices.Equal(got, []string{"redis", "saves"}) {
		t.Fatalf("got %v", got)
	}
	old := time.Now().Add(-11 * time.Minute)
	if err := os.Chtimes(stamp, old, old); err != nil {
		t.Fatal(err)
	}
	server.Close()
	if got := newWatch(server.URL, stamp).problems(context.Background()); !slices.Equal(got, []string{serverDown, staleBackup}) {
		t.Fatalf("got %v", got)
	}
}

func TestNotifier_HidesTheAddress(t *testing.T) {
	var body string
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		raw, _ := io.ReadAll(r.Body)
		body = string(raw)
		w.WriteHeader(http.StatusForbidden)
	}))
	defer server.Close()
	err := newNotifier(server.URL+"/token", "7").send(context.Background(), "hỏng")
	if err == nil || strings.Contains(err.Error(), "token") || !strings.Contains(body, `"text":"hỏng"`) || !strings.Contains(body, `"chat_id":"7"`) {
		t.Fatalf("error %v, body %s", err, body)
	}
}
