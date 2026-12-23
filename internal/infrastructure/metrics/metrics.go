// Open-sourced by BaoLT

// Prometheus metrics of the game server, served on /metrics together with the Go runtime metrics.
// Every metric here is updated somewhere: calls by the dispatcher, saves by the player cache, the
// rest is read at scrape time through RegisterGauge.
package metrics

import (
	"net/http"
	"net/http/pprof"
	"os"
	"time"

	"github.com/prometheus/client_golang/prometheus"
	"github.com/prometheus/client_golang/prometheus/promauto"
	"github.com/prometheus/client_golang/prometheus/promhttp"
	"go.uber.org/zap"
)

const (
	OutcomeOK       = "ok"
	OutcomeRejected = "rejected"
	OutcomeFailed   = "failed"
	OutcomePanic    = "panic"
	OutcomeLimited  = "rate_limited"
	UnknownMethod   = "unknown"
)

var (
	RPCRequestsTotal = promauto.NewCounterVec(
		prometheus.CounterOpts{Name: "mcgame_rpc_requests_total", Help: "Calls from game clients by outcome"},
		[]string{"method", "outcome"},
	)

	RPCDuration = promauto.NewHistogramVec(
		prometheus.HistogramOpts{
			Name:    "mcgame_rpc_duration_seconds",
			Help:    "Time to handle a call",
			Buckets: []float64{.001, .005, .01, .025, .05, .1, .2, .5, 1, 5},
		},
		[]string{"method"},
	)

	SaveDuration = promauto.NewHistogram(prometheus.HistogramOpts{
		Name:    "mcgame_save_duration_seconds",
		Help:    "Time to store one player",
		Buckets: []float64{.005, .01, .025, .05, .1, .25, .5, 1, 5},
	})

	SaveFailuresTotal = promauto.NewCounter(prometheus.CounterOpts{
		Name: "mcgame_save_failures_total",
		Help: "Player saves that failed and will be tried again",
	})
)

var connectionsRefusedTotal = promauto.NewCounterVec(prometheus.CounterOpts{
	Name: "mcgame_connections_refused_total",
	Help: "Connections refused or dropped by the limits of the game port",
}, []string{"reason"})

func ConnectionRefused(reason string) { connectionsRefusedTotal.WithLabelValues(reason).Inc() }

func RegisterGauge(name, help string, read func() float64) {
	promauto.NewGaugeFunc(prometheus.GaugeOpts{Name: name, Help: help}, read)
}

func ObserveRPC(method, outcome string, duration time.Duration) {
	RPCRequestsTotal.WithLabelValues(method, outcome).Inc()
	RPCDuration.WithLabelValues(method).Observe(duration.Seconds())
}

func StartMetricsServer(port string, logger *zap.Logger) {
	mux := http.NewServeMux()
	mux.Handle("/metrics", promhttp.Handler())
	if os.Getenv("MCGAME_PROFILING") == "true" {
		mux.HandleFunc("/debug/pprof/", pprof.Index)
		mux.HandleFunc("/debug/pprof/profile", pprof.Profile)
	}
	server := &http.Server{Addr: ":" + port, Handler: mux, ReadHeaderTimeout: 5 * time.Second}

	logger.Info("Starting Prometheus metrics server", zap.String("port", port))

	go func() {
		if err := server.ListenAndServe(); err != nil {
			logger.Error("Failed to start metrics server", zap.Error(err))
		}
	}()
}
