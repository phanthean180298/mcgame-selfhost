package health

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"go.uber.org/zap"
)

func TestServeHTTP_NamesTheFailingPartWithoutTheReason(t *testing.T) {
	fine := func(context.Context) error { return nil }
	broken := func(context.Context) error { return errors.New("password=secret refused") }
	for name, probes := range map[string]map[string]Probe{
		"all fine":   {"database": fine, "redis": fine},
		"redis down": {"database": fine, "redis": broken},
	} {
		rec := httptest.NewRecorder()
		NewChecker(probes, zap.NewNop()).ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/health", nil))
		body := rec.Body.String()
		var report Report
		if err := json.Unmarshal([]byte(body), &report); err != nil {
			t.Fatal(err)
		}
		wantOK := name == "all fine"
		if report.OK != wantOK || report.Checks["redis"] != wantOK || !report.Checks["database"] {
			t.Errorf("%s: %+v", name, report)
		}
		if (rec.Code == http.StatusOK) != wantOK || strings.Contains(body, "secret") {
			t.Errorf("%s: status %d, body %s", name, rec.Code, body)
		}
	}
}
