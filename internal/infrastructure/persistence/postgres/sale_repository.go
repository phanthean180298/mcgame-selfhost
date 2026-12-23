// Sales to a shop: player.sell_bag_item removes the item and pays the wallet in one transaction.
package postgres

import (
	"context"
	"fmt"

	"mcgame-server/internal/domain/audit"
	"mcgame-server/internal/domain/grant"
)

type SaleRepository struct {
	db *Database
}

func NewSaleRepository(db *Database) *SaleRepository {
	return &SaleRepository{db: db}
}

func (r *SaleRepository) SellItem(ctx context.Context, sale grant.Sale) error {
	var sold bool
	err := r.db.writeRow(audit.WithReason(ctx, "shop_sale"), &sold, "select player.sell_bag_item($1, $2, $3, $4, $5)",
		sale.CharacterID, sale.ItemID, sale.StackCount, sale.Money, sale.MoneyBind)
	if err != nil {
		return fmt.Errorf("sell item %d: %w", sale.ItemID, err)
	}
	if !sold {
		return grant.ErrItemChanged
	}
	return nil
}
