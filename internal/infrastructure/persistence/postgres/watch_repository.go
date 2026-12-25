// Addresses that are blocked or passed, alerts and warning mails (application/watch).
package postgres

import (
	"context"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"mcgame-server/internal/application/watch"
)

type WatchRepository struct {
	db *Database
}

func NewWatchRepository(db *Database) *WatchRepository { return &WatchRepository{db: db} }

func (r *WatchRepository) IsBlocked(ctx context.Context, address string) (bool, error) {
	var blocked bool
	if err := r.db.pool.QueryRow(ctx, "select public.is_address_blocked($1)", address).Scan(&blocked); err != nil {
		return false, fmt.Errorf("look up the address: %w", err)
	}
	return blocked, nil
}

func (r *WatchRepository) PassedAddresses(ctx context.Context) (map[string]bool, error) {
	rows, err := r.db.pool.Query(ctx, "select * from public.passed_addresses()")
	if err != nil {
		return nil, fmt.Errorf("list passed addresses: %w", err)
	}
	addresses, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return nil, fmt.Errorf("list passed addresses: %w", err)
	}
	passed := make(map[string]bool, len(addresses))
	for _, address := range addresses {
		passed[address] = true
	}
	return passed, nil
}

func (r *WatchRepository) RaiseAlert(ctx context.Context, kind, accountID string, score int, evidence []byte) error {
	account, err := uuid.Parse(accountID)
	if err != nil {
		return fmt.Errorf("alert for %q: %w", accountID, err)
	}
	if _, err := r.db.pool.Exec(ctx, "select public.raise_player_alert($1, $2, null, $3, $4)", kind, account, score, string(evidence)); err != nil {
		return fmt.Errorf("store the alert: %w", err)
	}
	return nil
}

func (r *WatchRepository) CheckAddresses(ctx context.Context, accounts int) (int, error) {
	var raised int
	if err := r.db.pool.QueryRow(ctx, "select public.check_shared_addresses($1)", accounts).Scan(&raised); err != nil {
		return 0, fmt.Errorf("check the addresses: %w", err)
	}
	return raised, nil
}

func (r *WatchRepository) ClaimLetters(ctx context.Context) ([]watch.Letter, error) {
	rows, err := r.db.pool.Query(ctx, "select * from public.claim_alert_mails()")
	if err != nil {
		return nil, fmt.Errorf("claim warning mails: %w", err)
	}
	letters, err := pgx.CollectRows(rows, pgx.RowToStructByPos[watch.Letter])
	if err != nil {
		return nil, fmt.Errorf("claim warning mails: %w", err)
	}
	return letters, nil
}

func (r *WatchRepository) LetterSent(ctx context.Context, id int64) error {
	if _, err := r.db.pool.Exec(ctx, "select public.mark_alert_mail_sent($1)", id); err != nil {
		return fmt.Errorf("mark warning mail %d: %w", id, err)
	}
	return nil
}
