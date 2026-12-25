// Food buffs of pets, stored in player.pet_buffs and reached through player.* functions only.
package postgres

import (
	"context"
	"time"

	domainpet "mcgame-server/internal/domain/pet"
	pkgerrors "mcgame-server/pkg/errors"
)

type PetBuffRepository struct {
	db *Database
}

func NewPetBuffRepository(db *Database) *PetBuffRepository {
	return &PetBuffRepository{db: db}
}

func (r *PetBuffRepository) ListFoodBuffs(ctx context.Context, petID int64, now time.Time) ([]domainpet.FoodBuff, error) {
	rows, err := r.db.pool.Query(ctx, "select * from player.list_pet_buffs($1, $2)", petID, now)
	if err != nil {
		return nil, pkgerrors.Wrap(err, "failed to list pet buffs")
	}
	defer rows.Close()
	var buffs []domainpet.FoodBuff
	for rows.Next() {
		var buff domainpet.FoodBuff
		if err := rows.Scan(&buff.BuffID, &buff.ExpiresAt, &buff.BattlesLeft); err != nil {
			return nil, pkgerrors.Wrap(err, "failed to scan pet buff")
		}
		buffs = append(buffs, buff)
	}
	if err := rows.Err(); err != nil {
		return nil, pkgerrors.Wrap(err, "failed to list pet buffs")
	}
	return buffs, nil
}

func (r *PetBuffRepository) StartFoodBuff(ctx context.Context, petID int64, buffID int, now time.Time, length time.Duration, battles int) error {
	_, err := r.db.pool.Exec(ctx, "select player.start_pet_buff($1, $2, $3, $4, $5)", petID, buffID, now, int(length.Seconds()), battles)
	if err != nil {
		return pkgerrors.Wrap(err, "failed to start pet buff")
	}
	return nil
}

func (r *PetBuffRepository) SpendFoodBattle(ctx context.Context, petID int64) error {
	if _, err := r.db.pool.Exec(ctx, "select player.spend_pet_battle($1)", petID); err != nil {
		return pkgerrors.Wrap(err, "failed to spend pet battle")
	}
	return nil
}
