// Ranking boards. The database function leaves out GM characters and banned accounts.
package postgres

import (
	"context"
	"fmt"

	"mcgame-server/internal/application/ranking"

	"github.com/jackc/pgx/v5"
)

type RankingRepository struct {
	db *Database
}

func NewRankingRepository(db *Database) *RankingRepository {
	return &RankingRepository{db: db}
}

func (r *RankingRepository) Board(ctx context.Context, category string, limit int) ([]ranking.Entry, error) {
	rows, err := r.db.pool.Query(ctx, "select * from player.ranking_board($1, $2)", category, limit)
	if err != nil {
		return nil, fmt.Errorf("read ranking %s: %w", category, err)
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (ranking.Entry, error) {
		var entry ranking.Entry
		err := row.Scan(&entry.CharacterID, &entry.Name, &entry.Guild, &entry.Value)
		return entry, err
	})
}
