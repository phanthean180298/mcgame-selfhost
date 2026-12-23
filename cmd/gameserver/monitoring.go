// Health probes and the gauges read when metrics are scraped. The ledger is compared with the
// stored balances once an hour, because the comparison reads the whole currency ledger.
package main

import (
	"context"
	"fmt"
	"sync/atomic"
	"time"

	"go.uber.org/zap"

	appcenter "mcgame-server/internal/application/center"
	"mcgame-server/internal/infrastructure/cache"
	"mcgame-server/internal/infrastructure/health"
	"mcgame-server/internal/infrastructure/metrics"
	"mcgame-server/internal/infrastructure/persistence/postgres"
	infraredis "mcgame-server/internal/infrastructure/redis"
	"mcgame-server/internal/infrastructure/rtmp"
)

const (
	ledgerCheckEvery   = time.Hour
	ledgerCheckTimeout = 5 * time.Minute
)

func startMonitoring(ctx context.Context, db *postgres.Database, redis *infraredis.Client, saver *appcenter.Service, players *cache.PlayerCache, server *rtmp.Server, log *zap.Logger) *health.Checker {
	var drift atomic.Int64
	go watchLedger(ctx, db, &drift, log)

	metrics.RegisterGauge("mcgame_rtmp_connections", "Open game connections", func() float64 { return float64(server.ConnectionCount()) })
	metrics.RegisterGauge("mcgame_active_players", "Characters in the game", func() float64 { return float64(len(server.GetOnlineCharacterIDs())) })
	metrics.RegisterGauge("mcgame_cached_players", "Characters held in memory", func() float64 { return float64(len(players.GetCachedPlayerIDs())) })
	metrics.RegisterGauge("mcgame_ledger_mismatches", "Balances that differ from the currency ledger", func() float64 { return float64(drift.Load()) })
	metrics.RegisterGauge("mcgame_db_connections_in_use", "Database connections in use", func() float64 { return float64(db.Pool().Stat().AcquiredConns()) })
	metrics.RegisterGauge("mcgame_db_connections_max", "Largest number of database connections", func() float64 { return float64(db.Pool().Stat().MaxConns()) })
	metrics.RegisterGauge("mcgame_db_waits_total", "Times a query had to wait for a free connection", func() float64 { return float64(db.Pool().Stat().EmptyAcquireCount()) })

	return health.NewChecker(map[string]health.Probe{
		"database": func(ctx context.Context) error { return db.Pool().Ping(ctx) },
		"redis":    func(ctx context.Context) error { return redis.GetClient().Ping(ctx).Err() },
		"saves":    saver.Healthy,
		"ledger": func(context.Context) error {
			if count := drift.Load(); count > 0 {
				return fmt.Errorf("%d balances differ from the ledger", count)
			}
			return nil
		},
	}, log)
}

func watchLedger(ctx context.Context, db *postgres.Database, drift *atomic.Int64, log *zap.Logger) {
	ticker := time.NewTicker(ledgerCheckEvery)
	defer ticker.Stop()
	for {
		checkCtx, cancel := context.WithTimeout(ctx, ledgerCheckTimeout)
		count, err := db.LedgerMismatches(checkCtx)
		cancel()
		if err != nil {
			log.Error("Ledger not compared", zap.Error(err))
		} else {
			drift.Store(count)
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}
