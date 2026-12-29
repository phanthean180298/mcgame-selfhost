// Mail store. Claiming a mail and delivering a campaign batch are single database functions.
package postgres

import (
	"context"
	"errors"
	"fmt"
	"time"

	"mcgame-server/internal/application/mail"
	"mcgame-server/internal/domain/item"

	"github.com/jackc/pgx/v5"
)

var sendRefusals = map[string]error{
	"no_recipient": mail.ErrNoRecipient,
	"self":         mail.ErrSelf,
	"blocked":      mail.ErrBlocked,
	"daily_limit":  mail.ErrDailyLimit,
	"mailbox_full": mail.ErrMailboxFull,
}

type MailRepository struct {
	db *Database
}

func NewMailRepository(db *Database) *MailRepository {
	return &MailRepository{db: db}
}

func (r *MailRepository) List(ctx context.Context, recipientID, mailID int64, limit int) ([]*mail.Mail, error) {
	rows, err := r.db.pool.Query(ctx, "select * from player.list_mails_with_items($1, $2, $3)", recipientID, mailID, limit)
	if err != nil {
		return nil, fmt.Errorf("list mails: %w", err)
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (*mail.Mail, error) {
		var m mail.Mail
		var thing, one []byte
		if err := row.Scan(&m.ID, &m.SenderID, &m.SenderName, &m.RecipientID, &m.Subject, &m.Text, &m.Money, &m.Gold,
			&m.Claimed, &m.ReadAt, &m.CreatedAt, &m.TemplateID, &m.ItemType, &m.StackCount, &m.IsBound, &thing,
			&m.CodMoney, &m.CodGold, &one); err != nil {
			return nil, err
		}
		keptThing, itemErr := keptItem(thing)
		keptOne, petErr := keptPet(one)
		m.Kept = mail.Kept{Item: keptThing, Pet: keptOne}
		return &m, errors.Join(itemErr, petErr)
	})
}

func (r *MailRepository) SendPlayer(ctx context.Context, senderID int64, recipient, subject, text string) (*mail.Sent, error) {
	var status string
	var sent mail.Sent
	err := r.db.pool.QueryRow(ctx, "select * from player.send_player_mail($1, $2, $3, $4, $5, $6, $7)",
		senderID, recipient, subject, text, mail.MailboxLimit, mail.DailySendLimit, mail.UnreadDays,
	).Scan(&status, &sent.MailID, &sent.RecipientID, &sent.RecipientName)
	if err != nil {
		return nil, fmt.Errorf("send mail: %w", err)
	}
	if refusal, refused := sendRefusals[status]; refused {
		return nil, refusal
	}
	return &sent, nil
}

func (r *MailRepository) MarkRead(ctx context.Context, mailID, recipientID int64) (time.Time, error) {
	var readAt *time.Time
	err := r.db.pool.QueryRow(ctx, "select player.read_mail($1, $2, $3)", mailID, recipientID, mail.ReadDays).Scan(&readAt)
	if err != nil {
		return time.Time{}, fmt.Errorf("read mail: %w", err)
	}
	if readAt == nil {
		return time.Time{}, mail.ErrGone
	}
	return *readAt, nil
}

func (r *MailRepository) Delete(ctx context.Context, mailIDs []int64, recipientID int64) ([]int64, []mail.Delivery, error) {
	rows, err := r.db.pool.Query(ctx, "select * from player.drop_mails($1, $2, $3)", mailIDs, recipientID, mail.UnreadDays)
	if err != nil {
		return nil, nil, fmt.Errorf("delete mails: %w", err)
	}
	var deleted []int64
	var returned []mail.Delivery
	var id int64
	var back mail.Delivery
	_, err = pgx.ForEachRow(rows, []any{&id, &back.MailID, &back.RecipientID}, func() error {
		deleted = append(deleted, id)
		if back.MailID > 0 {
			returned = append(returned, back)
		}
		return nil
	})
	if err != nil {
		return nil, nil, fmt.Errorf("delete mails: %w", err)
	}
	return deleted, returned, nil
}

func (r *MailRepository) Claim(ctx context.Context, m *mail.Mail, items []*item.Item) (*mail.Delivery, error) {
	payload, err := bagItemsJSON(items)
	if err != nil {
		return nil, err
	}
	var status string
	var ids []int64
	var payment mail.Delivery
	err = r.db.pool.QueryRow(ctx, "select * from player.claim_parcel($1, $2, $3::jsonb, $4, $5, $6)",
		m.ID, m.RecipientID, payload, m.CodMoney, m.CodGold, mail.UnreadDays,
	).Scan(&status, &ids, &payment.MailID, &payment.RecipientID)
	if err != nil {
		return nil, parcelError(fmt.Sprintf("claim mail %d", m.ID), err)
	}
	switch status {
	case "claimed":
		if payment.MailID == 0 {
			return nil, assignItemIDs(items, ids)
		}
		return &payment, assignItemIDs(items, ids)
	case "already":
		return nil, mail.ErrClaimed
	default:
		return nil, mail.ErrGone
	}
}

func (r *MailRepository) CreateCampaign(ctx context.Context, c mail.Campaign) (int64, bool, error) {
	var templateID, itemType, stackCount *int
	if c.TemplateID > 0 {
		kind := int(c.ItemType)
		templateID, itemType, stackCount = &c.TemplateID, &kind, &c.StackCount
	}
	var id int64
	var created bool
	err := r.db.pool.QueryRow(ctx, "select * from player.create_mail_campaign($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)",
		c.Reference, c.Subject, c.Text, c.Money, c.Gold, templateID, itemType, stackCount, c.IsBound, c.RecipientIDs, c.CreatedBy,
	).Scan(&id, &created)
	if err != nil {
		return 0, false, fmt.Errorf("create system mail: %w", err)
	}
	return id, created, nil
}

func (r *MailRepository) DeliverCampaign(ctx context.Context, campaignID int64, limit int) ([]mail.Delivery, bool, error) {
	rows, err := r.db.pool.Query(ctx, "select * from player.deliver_mail_campaign($1, $2, $3)", campaignID, limit, mail.UnreadDays)
	if err != nil {
		return nil, false, fmt.Errorf("deliver system mail %d: %w", campaignID, err)
	}
	var delivered []mail.Delivery
	var delivery mail.Delivery
	finished := false
	_, err = pgx.ForEachRow(rows, []any{&delivery.MailID, &delivery.RecipientID, &finished}, func() error {
		if delivery.MailID > 0 {
			delivered = append(delivered, delivery)
		}
		return nil
	})
	if err != nil {
		return nil, false, fmt.Errorf("deliver system mail %d: %w", campaignID, err)
	}
	return delivered, finished, nil
}

func (r *MailRepository) UnfinishedCampaigns(ctx context.Context) ([]int64, error) {
	rows, err := r.db.pool.Query(ctx, "select * from player.list_unfinished_mail_campaigns()")
	if err != nil {
		return nil, errors.Join(errors.New("list system mails"), err)
	}
	return pgx.CollectRows(rows, pgx.RowTo[int64])
}
