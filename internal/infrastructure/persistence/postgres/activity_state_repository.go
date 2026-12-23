// Activity progress in player.character_activity_states, reached through its functions.
package postgres

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
)

type ActivityStateRepository struct {
	db *Database
}

func NewActivityStateRepository(db *Database) *ActivityStateRepository {
	return &ActivityStateRepository{db: db}
}

func (r *ActivityStateRepository) Get(ctx context.Context, characterID int64, activity string) (int, []byte, error) {
	var version int
	var state []byte
	err := r.db.pool.QueryRow(ctx, "select version, state from player.get_activity_state($1, $2)", characterID, activity).Scan(&version, &state)
	if errors.Is(err, pgx.ErrNoRows) {
		return 0, nil, nil
	}
	if err != nil {
		return 0, nil, fmt.Errorf("get activity state %s: %w", activity, err)
	}
	return version, state, nil
}

func (r *ActivityStateRepository) Save(ctx context.Context, characterID int64, activity string, version int, state []byte) (bool, error) {
	var saved bool
	err := r.db.pool.QueryRow(ctx, "select player.save_activity_state($1, $2, $3, $4::jsonb)", characterID, activity, version, string(state)).Scan(&saved)
	if err != nil {
		return false, fmt.Errorf("save activity state %s: %w", activity, err)
	}
	return saved, nil
}
