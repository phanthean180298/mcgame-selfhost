// Mails between players with things: each step is one database function that moves everything or nothing.
package postgres

import (
	"context"
	"errors"
	"fmt"

	"mcgame-server/internal/application/mail"
	"mcgame-server/internal/domain/grant"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

var parcelRefusals = map[string]error{
	"not enough currency": grant.ErrTooPoor,
	"mail item changed":   grant.ErrItemChanged,
	"mail pet changed":    grant.ErrItemChanged,
	"mail cost changed":   mail.ErrPayment,
	"invalid parcel":      mail.ErrInvalidGift,
}

func (r *MailRepository) SendParcel(ctx context.Context, senderID int64, recipient, subject, text string, parcel mail.Parcel, taken grant.Taken) (*mail.Sent, error) {
	stack := 0
	if taken.Item != nil {
		stack = taken.Item.StackCount
	}
	var status string
	var sent mail.Sent
	err := r.db.pool.QueryRow(ctx, "select * from player.send_parcel($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)",
		senderID, recipient, subject, text, parcel.Money, parcel.Gold, parcel.CodMoney, parcel.CodGold,
		parcel.ItemID, stack, parcel.PetID, mail.MailboxLimit, mail.DailySendLimit, mail.UnreadDays,
	).Scan(&status, &sent.MailID, &sent.RecipientID, &sent.RecipientName)
	if err != nil {
		return nil, parcelError("send mail with things", err)
	}
	if refusal, refused := sendRefusals[status]; refused {
		return nil, refusal
	}
	return &sent, nil
}

func (r *MailRepository) ReturnExpired(ctx context.Context, limit int) ([]mail.Delivery, error) {
	rows, err := r.db.pool.Query(ctx, "select * from player.return_expired_parcels($1, $2)", limit, mail.UnreadDays)
	if err != nil {
		return nil, fmt.Errorf("return expired mails: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[mail.Delivery])
}

func parcelError(step string, err error) error {
	var refused *pgconn.PgError
	if errors.As(err, &refused) && refused.Code == raisedException {
		if known, ok := parcelRefusals[refused.Message]; ok {
			return known
		}
	}
	return fmt.Errorf("%s: %w", step, err)
}
