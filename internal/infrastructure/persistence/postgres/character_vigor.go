// Daily vigor refill; the day of the last refill is in player.character_resources.vigor_day.
package postgres

import (
	"context"

	pkgerrors "mcgame-server/pkg/errors"
)

func (r *CharacterRepository) RefillVigor(ctx context.Context, characterID int64, day string) (bool, error) {
	var refilled bool
	if err := r.db.pool.QueryRow(ctx, "select player.refill_character_vigor($1, $2::text::date)", characterID, day).Scan(&refilled); err != nil {
		return false, pkgerrors.Wrap(err, "failed to refill vigor")
	}
	return refilled, nil
}
