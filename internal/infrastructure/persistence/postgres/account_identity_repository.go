// The part of an account the law asks for: sealed identity, consent, play time per day, export and
// closing. The database never sees a readable name, birth date or phone.
package postgres

import (
	"context"

	"github.com/google/uuid"

	"mcgame-server/internal/application/account"
	"mcgame-server/internal/domain/auth"
	pkgerrors "mcgame-server/pkg/errors"
)

func (r *AccountRepository) Register(ctx context.Context, registered *auth.Account, enrolment account.Enrolment) (bool, error) {
	var created bool
	err := r.db.pool.QueryRow(ctx, "select public.register_account($1, $2, $3, $4, $5, $6, $7, $8)",
		registered.ID, registered.Username, registered.PasswordHash, registered.Email,
		enrolment.PhoneKey, enrolment.Sealed, enrolment.ByGuardian, enrolment.DocumentsVersion).Scan(&created)
	return created, pkgerrors.Wrap(err, "failed to register account")
}

func (r *AccountRepository) PhoneKey(ctx context.Context, username string) (string, error) {
	var key *string
	if err := r.db.pool.QueryRow(ctx, "select public.get_account_phone_key($1)", username).Scan(&key); err != nil {
		return "", pkgerrors.Wrap(err, "failed to read the phone digest")
	}
	if key == nil {
		return "", nil
	}
	return *key, nil
}

func (r *AccountRepository) SealedIdentity(ctx context.Context, id uuid.UUID) ([]byte, error) {
	var sealed []byte
	err := r.db.pool.QueryRow(ctx, "select public.get_account_identity($1)", id).Scan(&sealed)
	return sealed, pkgerrors.Wrap(err, "failed to read the identity")
}

func (r *AccountRepository) Export(ctx context.Context, id uuid.UUID) ([]byte, error) {
	var records []byte
	err := r.db.pool.QueryRow(ctx, "select public.export_account($1)", id).Scan(&records)
	return records, pkgerrors.Wrap(err, "failed to export the account")
}

func (r *AccountRepository) Close(ctx context.Context, id uuid.UUID) error {
	var closed bool
	if err := r.db.pool.QueryRow(ctx, "select public.close_account($1)", id).Scan(&closed); err != nil {
		return pkgerrors.Wrap(err, "failed to close the account")
	}
	if !closed {
		return pkgerrors.ErrAccountNotFound
	}
	return nil
}

func (r *AccountRepository) PlayTime(ctx context.Context, id uuid.UUID) (int, error) {
	var seconds int
	err := r.db.pool.QueryRow(ctx, "select public.get_play_time($1)", id).Scan(&seconds)
	return seconds, pkgerrors.Wrap(err, "failed to read the play time")
}

func (r *AccountRepository) AddPlayTime(ctx context.Context, spent map[uuid.UUID]int) (map[uuid.UUID]int, error) {
	ids, seconds := make([]uuid.UUID, 0, len(spent)), make([]int32, 0, len(spent))
	for id, s := range spent {
		ids, seconds = append(ids, id), append(seconds, int32(s))
	}
	rows, err := r.db.pool.Query(ctx, "select account_id, seconds from public.add_play_time($1, $2)", ids, seconds)
	if err != nil {
		return nil, pkgerrors.Wrap(err, "failed to store the play time")
	}
	defer rows.Close()
	totals := make(map[uuid.UUID]int, len(spent))
	for rows.Next() {
		var id uuid.UUID
		var total int
		if err := rows.Scan(&id, &total); err != nil {
			return nil, err
		}
		totals[id] = total
	}
	return totals, rows.Err()
}
