// The rights of a player over their own data: read it and close the account. Both need the password.
// A closed account can no longer sign in. Its data is erased after the time Decree 147 makes the
// operator keep it (erase_closed_accounts); the ledgers stay, with ids only.
package account

import (
	"context"
	"encoding/json"

	"github.com/google/uuid"
	"go.uber.org/zap"

	"mcgame-server/internal/domain/identity"
)

const DocumentsVersion = "nhap-2026-12-23"

type Enrolment struct {
	PhoneKey         string
	Sealed           []byte
	ByGuardian       bool
	DocumentsVersion string
}

type Vault interface {
	Seal(account uuid.UUID, person identity.Identity) ([]byte, error)
	Open(account uuid.UUID, sealed []byte) (identity.Identity, error)
	PhoneKey(phone string) string
}

type personalData struct {
	Identity *identity.Identity `json:"identity"`
	Records  json.RawMessage    `json:"records"`
}

func (s *Service) PersonalData(ctx context.Context, username, password, ip string) ([]byte, error) {
	account, err := s.authenticate(ctx, username, password, ip)
	if err != nil {
		return nil, err
	}
	records, err := s.accounts.Export(ctx, account.ID)
	if err != nil {
		return nil, err
	}
	data := personalData{Records: records}
	sealed, err := s.accounts.SealedIdentity(ctx, account.ID)
	if err != nil {
		return nil, err
	}
	if len(sealed) > 0 {
		person, err := s.vault.Open(account.ID, sealed)
		if err != nil {
			return nil, err
		}
		data.Identity = &person
	}
	return json.MarshalIndent(data, "", "  ")
}

func (s *Service) Close(ctx context.Context, username, password, ip string) error {
	account, err := s.authenticate(ctx, username, password, ip)
	if err != nil {
		return err
	}
	if err := s.accounts.Close(ctx, account.ID); err != nil {
		return err
	}
	s.logger.Info("Account closed by its owner", zap.String("account_id", account.ID.String()))
	return s.closeSessions(ctx, account)
}
