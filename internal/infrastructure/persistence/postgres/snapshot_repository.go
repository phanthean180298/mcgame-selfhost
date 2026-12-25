// Copies of a character taken every two hours and at sign-in, and going back to one.
// The rules live in the functions of schema player: what a copy holds (character_table_kinds) and
// what is held back because the player gave it to someone else (assets_given_away). The table is
// UNLOGGED: copies do not fill the continuous backup, and they are lost if Postgres crashes.
package postgres

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5/pgconn"

	"mcgame-server/internal/infrastructure/adminhttp"
)

type SnapshotRepository struct {
	db *Database
}

func NewSnapshotRepository(db *Database) *SnapshotRepository {
	return &SnapshotRepository{db: db}
}

func (r *SnapshotRepository) Take(ctx context.Context, characterIDs []int64) (int, error) {
	var taken int
	err := r.db.pool.QueryRow(ctx, "select player.take_character_snapshots($1, 'scheduled')", characterIDs).Scan(&taken)
	return taken, err
}

func (r *SnapshotRepository) TakeAtSignIn(ctx context.Context, characterID int64) error {
	_, err := r.db.pool.Exec(ctx, "select player.take_character_snapshots($1, 'sign_in', '2 hours')", []int64{characterID})
	return err
}

func (r *SnapshotRepository) Purge(ctx context.Context, days int) (int64, error) {
	var gone int64
	err := r.db.pool.QueryRow(ctx, "select player.purge_character_snapshots($1)", days).Scan(&gone)
	return gone, err
}

func (r *SnapshotRepository) Restore(ctx context.Context, snapshotID, characterID int64) error {
	_, err := r.db.pool.Exec(ctx, "select player.restore_character_snapshot($1, $2)", snapshotID, characterID)
	return restoreError(err)
}

func (r *SnapshotRepository) RestoreItem(ctx context.Context, snapshotID, characterID, itemID int64) (int64, error) {
	var restored int64
	err := r.db.pool.QueryRow(ctx, "select player.restore_snapshot_item($1, $2, $3)", snapshotID, characterID, itemID).Scan(&restored)
	return restored, restoreError(err)
}

func restoreError(err error) error {
	var refused *pgconn.PgError
	if errors.As(err, &refused) && refused.Code == raisedException {
		return fmt.Errorf("%w: %s", adminhttp.ErrRestoreRefused, refused.Message)
	}
	return err
}
