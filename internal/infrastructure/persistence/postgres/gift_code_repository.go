// Gift code store. Redeeming is one database function: limits, the redemption row and the mails.
package postgres

import (
	"context"
	"fmt"

	"mcgame-server/internal/application/giftcode"
	"mcgame-server/internal/application/mail"

	"github.com/jackc/pgx/v5"
)

var redeemRefusals = map[string]error{
	"unknown": giftcode.ErrUnknown,
	"closed":  giftcode.ErrClosed,
	"already": giftcode.ErrAlreadyUsed,
	"used_up": giftcode.ErrUsedUp,
}

type GiftCodeRepository struct {
	db *Database
}

func NewGiftCodeRepository(db *Database) *GiftCodeRepository {
	return &GiftCodeRepository{db: db}
}

func (r *GiftCodeRepository) Rewards(ctx context.Context, code string) ([]giftcode.Reward, error) {
	rows, err := r.db.pool.Query(ctx, "select * from player.gift_code_rewards($1)", code)
	if err != nil {
		return nil, fmt.Errorf("read gift code rewards: %w", err)
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (giftcode.Reward, error) {
		var reward giftcode.Reward
		err := row.Scan(&reward.Type, &reward.Amount, &reward.ItemID)
		return reward, err
	})
}

func (r *GiftCodeRepository) Redeem(ctx context.Context, characterID int64, code string) ([]int64, error) {
	var status string
	var mailIDs []int64
	err := r.db.pool.QueryRow(ctx, "select * from player.redeem_gift_code($1, $2, $3)", characterID, code, mail.UnreadDays).
		Scan(&status, &mailIDs)
	if err != nil {
		return nil, fmt.Errorf("redeem gift code: %w", err)
	}
	if refusal, refused := redeemRefusals[status]; refused {
		return nil, refusal
	}
	return mailIDs, nil
}
