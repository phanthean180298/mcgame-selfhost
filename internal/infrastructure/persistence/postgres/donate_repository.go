// Donate store. Each change is one database function that locks the account first.
package postgres

import (
	"context"
	"encoding/json"
	"fmt"

	"mcgame-server/internal/application/donate"
	"mcgame-server/internal/application/mail"
	"mcgame-server/internal/domain/item"

	"github.com/jackc/pgx/v5"
)

var donateRefusals = map[string]error{
	"off":         donate.ErrOff,
	"repeated":    donate.ErrRepeated,
	"not_enough":  donate.ErrNotEnough,
	"closed":      donate.ErrClosed,
	"changed":     donate.ErrChanged,
	"limit":       donate.ErrLimit,
	"not_reached": donate.ErrNotReached,
	"already":     donate.ErrClaimed,
}

type DonateRepository struct {
	db *Database
}

func NewDonateRepository(db *Database) *DonateRepository {
	return &DonateRepository{db: db}
}

func (r *DonateRepository) State(ctx context.Context, characterID int64) (*donate.State, error) {
	var raw []byte
	if err := r.db.pool.QueryRow(ctx, "select player.donate_state($1)", characterID).Scan(&raw); err != nil {
		return nil, fmt.Errorf("read donate state: %w", err)
	}
	var state donate.State
	if err := json.Unmarshal(raw, &state); err != nil {
		return nil, fmt.Errorf("donate state of character %d: %w", characterID, err)
	}
	return &state, nil
}

func (r *DonateRepository) History(ctx context.Context, characterID int64, limit int) ([]donate.Entry, error) {
	rows, err := r.db.pool.Query(ctx, "select * from player.donate_history($1, $2)", characterID, limit)
	if err != nil {
		return nil, fmt.Errorf("read donate history: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[donate.Entry])
}

func (r *DonateRepository) Exchange(ctx context.Context, characterID, coin, gold int64, request string) error {
	var status string
	err := r.db.pool.QueryRow(ctx, "select player.exchange_coin($1, $2, $3, $4)", characterID, coin, gold, request).Scan(&status)
	if err != nil {
		return fmt.Errorf("exchange coin: %w", err)
	}
	return donateResult(status, "done")
}

func (r *DonateRepository) Buy(ctx context.Context, p donate.Purchase, items []*item.Item) error {
	payload, err := bagItemsJSON(items)
	if err != nil {
		return err
	}
	var status string
	var ids []int64
	err = r.db.pool.QueryRow(ctx, "select * from player.buy_donate_good($1, $2, $3, $4, $5, $6::jsonb)",
		p.CharacterID, p.GoodID, p.Quantity, p.Price, p.Request, payload).Scan(&status, &ids)
	if err != nil {
		return fmt.Errorf("buy donate good: %w", err)
	}
	if err := donateResult(status, "done"); err != nil {
		return err
	}
	return assignItemIDs(items, ids)
}

func (r *DonateRepository) ClaimMilestone(ctx context.Context, characterID, milestoneID int64) ([]int64, error) {
	var status string
	var mailIDs []int64
	err := r.db.pool.QueryRow(ctx, "select * from player.claim_coin_milestone($1, $2, $3)", characterID, milestoneID, mail.UnreadDays).
		Scan(&status, &mailIDs)
	if err != nil {
		return nil, fmt.Errorf("claim milestone: %w", err)
	}
	return mailIDs, donateResult(status, "claimed")
}

func donateResult(status, success string) error {
	if status == success {
		return nil
	}
	if refusal, known := donateRefusals[status]; known {
		return refusal
	}
	return fmt.Errorf("unknown answer %q", status)
}
