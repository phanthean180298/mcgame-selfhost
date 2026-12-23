// Chat mutes and support requests.
package postgres

import (
	"context"
	"errors"
	"fmt"
	"time"

	"mcgame-server/internal/application/mail"
	"mcgame-server/internal/application/moderation"
	"mcgame-server/internal/application/support"

	"github.com/jackc/pgx/v5"
)

var supportRefusals = map[string]error{
	"no_player": support.ErrNoTarget,
	"no_target": support.ErrNoTarget,
	"too_many":  support.ErrTooMany,
	"not_found": support.ErrGone,
	"already":   support.ErrAnswered,
}

type ModerationRepository struct {
	db *Database
}

func NewModerationRepository(db *Database) *ModerationRepository {
	return &ModerationRepository{db: db}
}

func (r *ModerationRepository) ActiveMute(ctx context.Context, accountID string) (*moderation.Mute, error) {
	var mute moderation.Mute
	err := r.db.pool.QueryRow(ctx,
		`select "muted_until", "reason" from "player"."chat_mutes" where "account_id" = $1::uuid and "muted_until" > now()`,
		accountID).Scan(&mute.Until, &mute.Reason)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("read chat mute: %w", err)
	}
	return &mute, nil
}

func (r *ModerationRepository) SetMute(ctx context.Context, accountID string, until time.Time, reason, actor string) error {
	_, err := r.db.pool.Exec(ctx, "select player.set_chat_mute($1::uuid, $2, $3, $4)", accountID, until, reason, actor)
	return err
}

func (r *ModerationRepository) DeleteMute(ctx context.Context, accountID string) error {
	_, err := r.db.pool.Exec(ctx, `delete from "player"."chat_mutes" where "account_id" = $1::uuid`, accountID)
	return err
}

func (r *ModerationRepository) Create(ctx context.Context, characterID int64, kind, message, reportedName string) error {
	var status string
	var id int64
	err := r.db.pool.QueryRow(ctx, "select * from player.create_support_request($1, $2, $3, $4, $5, $6)",
		characterID, kind, message, reportedName, support.MaxOpen, support.MaxDaily).Scan(&status, &id)
	if err != nil {
		return fmt.Errorf("store support request: %w", err)
	}
	return supportRefusals[status]
}

func (r *ModerationRepository) Answer(ctx context.Context, requestID int64, answer, actor string) (mail.Delivery, error) {
	var status string
	var delivery mail.Delivery
	err := r.db.pool.QueryRow(ctx, "select * from player.answer_support_request($1, $2, $3, $4)",
		requestID, answer, actor, mail.UnreadDays).Scan(&status, &delivery.MailID, &delivery.RecipientID)
	if err != nil {
		return mail.Delivery{}, fmt.Errorf("answer support request: %w", err)
	}
	return delivery, supportRefusals[status]
}
