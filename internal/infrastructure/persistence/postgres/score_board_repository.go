// Open-sourced by BaoLT

// Highest or lowest scores of an activity board, read through player.top_activity_scores.
package postgres

import (
	"context"
	"fmt"

	"mcgame-server/internal/application/scoreboard"

	"github.com/jackc/pgx/v5"
)

func (r *ActivityStateRepository) TopScores(ctx context.Context, board, period string, lowest bool, limit int) ([]scoreboard.Entry, error) {
	rows, err := r.db.pool.Query(ctx, "select character_id, name, score from player.top_activity_scores($1, $2, $3, $4)", board, period, lowest, limit)
	if err != nil {
		return nil, fmt.Errorf("top scores %s: %w", board, err)
	}
	entries, err := pgx.CollectRows(rows, pgx.RowToStructByPos[scoreboard.Entry])
	if err != nil {
		return nil, fmt.Errorf("read top scores %s: %w", board, err)
	}
	return entries, nil
}
