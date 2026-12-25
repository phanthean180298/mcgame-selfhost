package auth

import (
	"context"
	"errors"
	"slices"
	"testing"

	"go.uber.org/zap"

	"mcgame-server/internal/domain/auth"
	pkgerrors "mcgame-server/pkg/errors"
)

type addressBook struct {
	blocked string
	err     error
}

func (b addressBook) IsBlocked(_ context.Context, address string) (bool, error) {
	return address == b.blocked, b.err
}

type nobody struct{ auth.AccountRepository }

func (nobody) FindByUsername(context.Context, string) (*auth.Account, error) {
	return nil, pkgerrors.ErrAccountNotFound
}

type history struct{ reasons []string }

func (h *history) RecordLogin(_ context.Context, _, _ string, _ bool, reason string) error {
	h.reasons = append(h.reasons, reason)
	return nil
}

func TestAuthenticate_ABlockedAddressIsRefusedAndWrittenDown(t *testing.T) {
	log := &history{}
	s := NewService(nobody{}, nil, zap.NewNop())
	s.SetLoginHistory(log)
	s.SetAddressBook(addressBook{blocked: "203.0.113.7"})
	try := func(address string) error {
		_, err := s.Authenticate(context.Background(), &LoginRequest{Username: "a", Password: "b", IPAddress: address})
		return err
	}
	if err := try("203.0.113.7"); !errors.Is(err, pkgerrors.ErrAddressBlocked) {
		t.Fatalf("blocked: %v", err)
	}
	if err := try("203.0.113.8"); !errors.Is(err, pkgerrors.ErrInvalidCredentials) {
		t.Fatalf("another address: %v", err)
	}
	if !slices.Equal(log.reasons, []string{"address_blocked", "wrong_password"}) {
		t.Fatalf("history %v", log.reasons)
	}
}
