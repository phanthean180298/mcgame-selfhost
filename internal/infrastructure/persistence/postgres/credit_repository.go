// Purchases of the point shops. player.buy_credit_good checks price, points and limit, then moves everything.
package postgres

import (
	"context"
	"fmt"

	"mcgame-server/internal/application/shop"
	"mcgame-server/internal/domain/item"

	"github.com/jackc/pgx/v5"
)

var creditRefusals = map[string]error{
	"closed":     shop.ErrNotForSale,
	"not_enough": shop.ErrCreditPoints,
	"limit":      shop.ErrCreditLimit,
}

type CreditRepository struct {
	db *Database
}

func NewCreditRepository(db *Database) *CreditRepository {
	return &CreditRepository{db: db}
}

func (r *CreditRepository) BuyCredit(ctx context.Context, p shop.CreditPurchase, items []*item.Item) error {
	payload, err := bagItemsJSON(items)
	if err != nil {
		return err
	}
	var status string
	var ids []int64
	err = r.db.pool.QueryRow(ctx, "select * from player.buy_credit_good($1, $2, $3, $4, $5::jsonb)",
		p.CharacterID, p.CreditID, p.Quantity, p.PointType, payload).Scan(&status, &ids)
	if err != nil {
		return fmt.Errorf("buy credit good: %w", err)
	}
	if status != "done" {
		if refusal, known := creditRefusals[status]; known {
			return refusal
		}
		return fmt.Errorf("unknown answer %q", status)
	}
	return assignItemIDs(items, ids)
}

func (r *CreditRepository) CreditUsed(ctx context.Context, characterID int64) ([]shop.CreditUse, error) {
	rows, err := r.db.pool.Query(ctx, "select * from player.credit_used($1)", characterID)
	if err != nil {
		return nil, fmt.Errorf("read credit limits: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[shop.CreditUse])
}
