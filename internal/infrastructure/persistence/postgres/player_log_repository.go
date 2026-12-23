// Chat log, deleted-item restore and the daily clean-up of chat and login logs. The currency
// ledger, item ledger and GM log are the record for disputes and are never cleaned up here.
package postgres

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5/pgconn"
	"go.uber.org/zap"

	"mcgame-server/internal/infrastructure/adminhttp"
)

const (
	minLogRetentionDays = 180
	raisedException     = "P0001"
)

type PlayerLogRepository struct {
	db     *Database
	logger *zap.Logger
}

func NewPlayerLogRepository(db *Database, logger *zap.Logger) *PlayerLogRepository {
	return &PlayerLogRepository{db: db, logger: logger}
}

func (r *PlayerLogRepository) RecordChat(ctx context.Context, characterID int64, name string, channel int, message string) error {
	_, err := r.db.pool.Exec(ctx, "select player.record_chat($1, $2, $3, $4)", characterID, name, channel, message)
	return err
}

func (r *PlayerLogRepository) RestoreDeletedItem(ctx context.Context, ledgerID, characterID int64) (int64, error) {
	var itemID int64
	err := r.db.pool.QueryRow(ctx, "select player.restore_deleted_item($1, $2)", ledgerID, characterID).Scan(&itemID)
	var refused *pgconn.PgError
	if errors.As(err, &refused) && refused.Code == raisedException {
		return 0, fmt.Errorf("%w: %s", adminhttp.ErrRestoreRefused, refused.Message)
	}
	return itemID, err
}

func (r *PlayerLogRepository) RunCleanup(ctx context.Context, retentionDays func() int) {
	ticker := time.NewTicker(ledgerCheckInterval)
	defer ticker.Stop()
	for {
		days := max(retentionDays(), minLogRetentionDays)
		if _, err := r.db.pool.Exec(ctx, "select player.purge_old_logs($1), player.purge_old_mails($1), public.erase_closed_accounts($1)", days); err != nil && ctx.Err() == nil {
			r.logger.Error("Old logs, mails and closed accounts not cleaned up", zap.Error(err))
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}
