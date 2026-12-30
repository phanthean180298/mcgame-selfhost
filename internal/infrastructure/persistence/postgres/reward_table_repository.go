// Reward tables of the code, written to the database at start so the dashboard can show them, and the rows somebody
// put in their place there.
package postgres

import (
	"context"
	"encoding/json"
	"fmt"

	"mcgame-server/internal/domain/rewardbook"
)

type RewardTableRepository struct {
	db *Database
}

func NewRewardTableRepository(db *Database) *RewardTableRepository {
	return &RewardTableRepository{db: db}
}

func (r *RewardTableRepository) Publish(ctx context.Context, tables []rewardbook.Table) error {
	payload, err := json.Marshal(tables)
	if err != nil {
		return fmt.Errorf("write reward tables: %w", err)
	}
	if _, err := r.db.Pool().Exec(ctx, "select data.publish_reward_tables($1)", payload); err != nil {
		return fmt.Errorf("publish reward tables: %w", err)
	}
	return nil
}

func (r *RewardTableRepository) Edited(ctx context.Context) (map[string][]rewardbook.Row, error) {
	var raw []byte
	if err := r.db.Pool().QueryRow(ctx, "select data.edited_reward_tables()").Scan(&raw); err != nil {
		return nil, fmt.Errorf("read reward tables: %w", err)
	}
	edited := map[string][]rewardbook.Row{}
	if err := json.Unmarshal(raw, &edited); err != nil {
		return nil, fmt.Errorf("read reward tables: %w", err)
	}
	return edited, nil
}
