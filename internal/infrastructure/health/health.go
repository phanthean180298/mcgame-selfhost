// Health report of the game server: each probe answers whether one part works. The report names the
// failing parts only; the reason goes to the log, because /health needs no secret.
package health

import (
	"context"
	"encoding/json"
	"net/http"
	"sync"
	"time"

	"go.uber.org/zap"
)

const probeTimeout = 2 * time.Second

type Probe func(ctx context.Context) error

type Report struct {
	OK     bool            `json:"ok"`
	Checks map[string]bool `json:"checks"`
}

type Checker struct {
	probes map[string]Probe
	logger *zap.Logger
}

func NewChecker(probes map[string]Probe, logger *zap.Logger) *Checker {
	return &Checker{probes: probes, logger: logger}
}

func (c *Checker) Check(ctx context.Context) Report {
	ctx, cancel := context.WithTimeout(ctx, probeTimeout)
	defer cancel()

	var mu sync.Mutex
	var wg sync.WaitGroup
	report := Report{OK: true, Checks: make(map[string]bool, len(c.probes))}
	for name, probe := range c.probes {
		wg.Go(func() {
			err := probe(ctx)
			if err != nil {
				c.logger.Error("Health check failed", zap.String("check", name), zap.Error(err))
			}
			mu.Lock()
			defer mu.Unlock()
			report.Checks[name] = err == nil
			report.OK = report.OK && err == nil
		})
	}
	wg.Wait()
	return report
}

func (c *Checker) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	report := c.Check(r.Context())
	w.Header().Set("Content-Type", "application/json")
	if !report.OK {
		w.WriteHeader(http.StatusServiceUnavailable)
	}
	_ = json.NewEncoder(w).Encode(report)
}
