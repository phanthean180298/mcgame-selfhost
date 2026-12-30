// The deal with a secret merchant: player.find_merchant takes the gold and gives the item, and a pet is created in the
// same transaction.
package postgres

import (
	"context"
	"fmt"

	"mcgame-server/internal/application/merchants"
	"mcgame-server/internal/domain/grant"
	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/domain/pet"
)

type MerchantRepository struct {
	db   *Database
	pets *PetRepository
}

func NewMerchantRepository(db *Database) *MerchantRepository {
	return &MerchantRepository{db: db, pets: NewPetRepository(db)}
}

func (r *MerchantRepository) FindMerchant(ctx context.Context, find merchants.Find, items []*item.Item, one *pet.Pet) error {
	payload, err := bagItemsJSON(items)
	if err != nil {
		return err
	}
	return r.db.WithTx(ctx, func(ctx context.Context) error {
		var status string
		var ids []int64
		err := r.db.pool.QueryRow(ctx, "select * from player.find_merchant($1, $2, $3, $4, $5, $6::jsonb)",
			find.CharacterID, find.Reference, find.NPCID, find.Choice, find.Gold, payload).Scan(&status, &ids)
		if err != nil {
			return fmt.Errorf("find merchant: %w", err)
		}
		switch status {
		case "done":
		case "repeated":
			return merchants.ErrFound
		case "not_enough":
			return grant.ErrTooPoor
		default:
			return fmt.Errorf("unknown answer %q", status)
		}
		if err := assignItemIDs(items, ids); err != nil || one == nil {
			return err
		}
		return r.pets.Save(ctx, one)
	})
}
