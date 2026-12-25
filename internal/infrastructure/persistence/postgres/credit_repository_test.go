// Database tests of the point shops.
package postgres

import (
	"context"
	"errors"
	"testing"

	"mcgame-server/internal/application/shop"
	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/item"
)

const (
	limitedCredit = 327
	limitedItem   = 4162
	limitedCost   = 13500
)

func creditGoods(count int, isBound bool) []*item.Item {
	it := item.NewItem(0, limitedItem, item.ItemTypeConsumable, item.SlotTypeBag, 1)
	it.StackCount, it.IsBound = count, isBound
	return []*item.Item{it}
}

func TestBuyCredit_PointsLimitAndGoods(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		repo := NewCreditRepository(db)
		who := seedOtherAccount(t, ctx, db, "zz_credit")
		buy := shop.CreditPurchase{CharacterID: who, CreditID: limitedCredit, Quantity: 1, PointType: character.CurrencyXcds2403p}
		if err := repo.BuyCredit(ctx, buy, creditGoods(1, true)); !errors.Is(err, shop.ErrCreditPoints) {
			t.Fatalf("without points: %v", err)
		}
		queryInt(t, ctx, db, "insert into player.character_currencies (character_id, currency_type, amount) values ($1, $2, $3) returning amount", who, buy.PointType, 3*limitedCost+7)
		for slot := 1; slot <= 2; slot++ {
			goods := creditGoods(1, true)
			goods[0].SlotIndex = slot
			if err := repo.BuyCredit(ctx, buy, goods); err != nil || goods[0].ID == 0 {
				t.Fatalf("buying: %v, item %d", err, goods[0].ID)
			}
		}
		if err := repo.BuyCredit(ctx, buy, creditGoods(1, true)); !errors.Is(err, shop.ErrCreditLimit) {
			t.Fatalf("a third time this month: %v", err)
		}
		if left := queryInt(t, ctx, db, "select amount from player.character_currencies where character_id = $1", who); left != limitedCost+7 {
			t.Fatalf("points left %d", left)
		}
		if owned := queryInt(t, ctx, db, "select sum(stack_count) from player.character_items where character_id = $1 and template_id = $2", who, limitedItem); owned != 2 {
			t.Fatalf("owns %d", owned)
		}
		used, err := repo.CreditUsed(ctx, who)
		if err != nil || len(used) != 1 || used[0] != (shop.CreditUse{CreditID: limitedCredit, LimitType: shop.LimitMonth, Used: 2}) {
			t.Fatalf("used %+v, %v", used, err)
		}
		queryInt(t, ctx, db, "with u as (update player.credit_purchases set created_at = created_at - interval '40 days' where character_id = $1 returning 1) select count(*) from u", who)
		if used, err := repo.CreditUsed(ctx, who); err != nil || len(used) != 0 {
			t.Fatalf("last month still counts: %+v, %v", used, err)
		}
	})
}

func TestBuyCredit_RefusesClosedGoodsAndWrongItems(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		repo := NewCreditRepository(db)
		who := seedOtherAccount(t, ctx, db, "zz_credit")
		queryInt(t, ctx, db, "insert into player.character_currencies (character_id, currency_type, amount) values ($1, $2, 1000000) returning amount", who, character.CurrencyXcds2403p)
		closed := queryInt(t, ctx, db, "select min(id) from data.data_tbl_credit where is_sell = 0")
		buy := shop.CreditPurchase{CharacterID: who, CreditID: int(closed), Quantity: 1, PointType: character.CurrencyXcds2403p}
		if err := repo.BuyCredit(ctx, buy, creditGoods(1, true)); !errors.Is(err, shop.ErrNotForSale) {
			t.Fatalf("closed good: %v", err)
		}
	})
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		who := seedOtherAccount(t, ctx, db, "zz_credit")
		queryInt(t, ctx, db, "insert into player.character_currencies (character_id, currency_type, amount) values ($1, $2, 1000000) returning amount", who, character.CurrencyXcds2403p)
		buy := shop.CreditPurchase{CharacterID: who, CreditID: limitedCredit, Quantity: 1, PointType: character.CurrencyXcds2403p}
		if err := NewCreditRepository(db).BuyCredit(ctx, buy, creditGoods(2, true)); err == nil {
			t.Fatal("two items for the price of one")
		}
	})
}
