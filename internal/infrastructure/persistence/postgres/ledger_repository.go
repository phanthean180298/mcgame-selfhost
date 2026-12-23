// Ledger upkeep: the monthly partitions of player.currency_ledger and player.item_ledger.
// Rows land in the default partition when a month was not prepared, so a failure loses nothing.
package postgres

import (
	"context"
	"fmt"
	"time"

	"go.uber.org/zap"
)

const (
	ledgerMonthsAhead   = 3
	ledgerCheckInterval = 24 * time.Hour
)

type LedgerRepository struct {
	db     *Database
	logger *zap.Logger
}

func NewLedgerRepository(db *Database, logger *zap.Logger) *LedgerRepository {
	return &LedgerRepository{db: db, logger: logger}
}

func (r *LedgerRepository) PreparePartitions(ctx context.Context) error {
	var created int
	if err := r.db.pool.QueryRow(ctx, "select player.prepare_ledger_partitions($1)", ledgerMonthsAhead).Scan(&created); err != nil {
		return fmt.Errorf("prepare ledger partitions: %w", err)
	}
	return nil
}

func (r *LedgerRepository) Run(ctx context.Context) {
	ticker := time.NewTicker(ledgerCheckInterval)
	defer ticker.Stop()
	for {
		if err := r.PreparePartitions(ctx); err != nil && ctx.Err() == nil {
			r.logger.Error("Ledger partitions are not ready", zap.Error(err))
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}
