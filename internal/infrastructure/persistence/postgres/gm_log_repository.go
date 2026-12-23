// Stores GM actions through security definer functions; the server role cannot edit past rows.
package postgres

import (
	"context"
	"encoding/json"
	"fmt"

	"mcgame-server/internal/domain/audit"
)

type GMLogRepository struct {
	db *Database
}

func NewGMLogRepository(db *Database) *GMLogRepository {
	return &GMLogRepository{db: db}
}

func (r *GMLogRepository) Begin(ctx context.Context, action audit.GMAction) (int64, error) {
	payload := action.Payload
	if !json.Valid(payload) {
		payload = json.RawMessage("{}")
	}
	var id int64
	err := r.db.pool.QueryRow(ctx, "select player.record_gm_action($1, $2, $3, $4, $5::jsonb, $6)",
		action.Actor, action.Source, action.Action, action.TargetID, string(payload), action.Reason).Scan(&id)
	if err != nil {
		return 0, fmt.Errorf("record gm action: %w", err)
	}
	return id, nil
}

func (r *GMLogRepository) Finish(ctx context.Context, id int64, succeeded bool) error {
	if _, err := r.db.pool.Exec(ctx, "select player.finish_gm_action($1, $2)", id, succeeded); err != nil {
		return fmt.Errorf("finish gm action: %w", err)
	}
	return nil
}
