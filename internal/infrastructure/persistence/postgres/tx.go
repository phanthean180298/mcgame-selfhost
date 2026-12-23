// Transactions carried in the context. Repositories keep calling db.pool.Query/QueryRow/Exec;
// inside Database.WithTx those calls join the open transaction instead of taking a new connection.
// The audit reason of the context goes with the transaction, for the ledger triggers.
package postgres

import (
	"context"
	"fmt"

	"mcgame-server/internal/domain/audit"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

type txKey struct{ pool *pgxpool.Pool }

type txPool struct {
	*pgxpool.Pool
}

func (p *txPool) current(ctx context.Context) (pgx.Tx, bool) {
	tx, ok := ctx.Value(txKey{p.Pool}).(pgx.Tx)
	return tx, ok
}

func (p *txPool) Exec(ctx context.Context, sql string, args ...any) (pgconn.CommandTag, error) {
	if tx, ok := p.current(ctx); ok {
		return tx.Exec(ctx, sql, args...)
	}
	return p.Pool.Exec(ctx, sql, args...)
}

func (p *txPool) Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error) {
	if tx, ok := p.current(ctx); ok {
		return tx.Query(ctx, sql, args...)
	}
	return p.Pool.Query(ctx, sql, args...)
}

func (p *txPool) QueryRow(ctx context.Context, sql string, args ...any) pgx.Row {
	if tx, ok := p.current(ctx); ok {
		return tx.QueryRow(ctx, sql, args...)
	}
	return p.Pool.QueryRow(ctx, sql, args...)
}

func (p *txPool) SendBatch(ctx context.Context, batch *pgx.Batch) pgx.BatchResults {
	if tx, ok := p.current(ctx); ok {
		return tx.SendBatch(ctx, batch)
	}
	return p.Pool.SendBatch(ctx, batch)
}

func (db *Database) WithTx(ctx context.Context, fn func(context.Context) error) error {
	if _, joined := db.pool.current(ctx); joined {
		return fn(ctx)
	}
	err := pgx.BeginFunc(ctx, db.pool.Pool, func(tx pgx.Tx) error {
		if reason := audit.Reason(ctx); reason != "" {
			if _, err := tx.Exec(ctx, "select set_config('mcgame.reason', $1, true)", reason); err != nil {
				return err
			}
		}
		return fn(context.WithValue(ctx, txKey{db.pool.Pool}, tx))
	})
	if err != nil {
		return fmt.Errorf("transaction rolled back: %w", err)
	}
	return nil
}

func (db *Database) writeRow(ctx context.Context, dest any, sql string, args ...any) error {
	return db.WithTx(ctx, func(ctx context.Context) error {
		return db.pool.QueryRow(ctx, sql, args...).Scan(dest)
	})
}
