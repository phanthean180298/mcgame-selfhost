// Database test for player.sell_bag_item. It rolls back.
package postgres

import (
	"context"
	"errors"
	"testing"

	"mcgame-server/internal/domain/grant"
)

func TestSale_PaysOnceAndOnlyTheOwner(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		seller, itemID := seedTrader(t, ctx, db, "zz_sale_a", 100)
		stranger, _ := seedTrader(t, ctx, db, "zz_sale_b", 100)
		repo := NewSaleRepository(db)
		sale := grant.Sale{CharacterID: seller, ItemID: itemID, StackCount: 1, Money: 5, MoneyBind: 7}

		foreign := sale
		foreign.CharacterID = stranger
		miscounted := sale
		miscounted.StackCount = 3
		for name, bad := range map[string]grant.Sale{"stranger": foreign, "count": miscounted} {
			if err := repo.SellItem(ctx, bad); !errors.Is(err, grant.ErrItemChanged) {
				t.Fatalf("%s: %v", name, err)
			}
		}
		if err := repo.SellItem(ctx, sale); err != nil {
			t.Fatal(err)
		}
		if err := repo.SellItem(ctx, sale); !errors.Is(err, grant.ErrItemChanged) {
			t.Fatalf("second sale: %v", err)
		}
		if got := queryInt(t, ctx, db, "select money * 1000 + money_bind from player.character_wallet where character_id = $1", seller); got != 105007 {
			t.Fatalf("wallet = %d", got)
		}
		if got := queryInt(t, ctx, db, "select money from player.character_wallet where character_id = $1", stranger); got != 100 {
			t.Fatalf("stranger = %d", got)
		}
	})
}
