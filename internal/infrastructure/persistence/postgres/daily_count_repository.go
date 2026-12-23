// Daily activity counts, kept in player.character_daily_counts and reached through its functions.
// Move changes a count only when it still has the expected value, so a reward tied to it pays once.
package postgres

import (
	"context"
	"fmt"
	"time"
)

const dayLayout = "2006-01-02"

type DailyCountRepository struct {
	db *Database
}

func NewDailyCountRepository(db *Database) *DailyCountRepository {
	return &DailyCountRepository{db: db}
}

func (r *DailyCountRepository) Add(ctx context.Context, characterID int64, day time.Time, kind string, step int) (int, error) {
	var done int
	err := r.db.pool.QueryRow(ctx, "select player.add_daily_count($1, $2::date, $3, $4)",
		characterID, day.Format(dayLayout), kind, step).Scan(&done)
	if err != nil {
		return 0, fmt.Errorf("add daily count %s: %w", kind, err)
	}
	return done, nil
}

func (r *DailyCountRepository) List(ctx context.Context, characterID int64, day time.Time) (map[string]int, error) {
	rows, err := r.db.pool.Query(ctx, "select kind, done from player.list_daily_counts($1, $2::date)", characterID, day.Format(dayLayout))
	if err != nil {
		return nil, fmt.Errorf("list daily counts: %w", err)
	}
	defer rows.Close()
	counts := make(map[string]int)
	for rows.Next() {
		var kind string
		var done int
		if err := rows.Scan(&kind, &done); err != nil {
			return nil, fmt.Errorf("read daily count: %w", err)
		}
		counts[kind] = done
	}
	return counts, rows.Err()
}

func (r *DailyCountRepository) Move(ctx context.Context, characterID int64, day time.Time, kind string, from, to int) (bool, error) {
	var moved bool
	err := r.db.pool.QueryRow(ctx, "select player.move_daily_count($1, $2::date, $3, $4, $5)",
		characterID, day.Format(dayLayout), kind, from, to).Scan(&moved)
	if err != nil {
		return false, fmt.Errorf("move daily count %s: %w", kind, err)
	}
	return moved, nil
}
