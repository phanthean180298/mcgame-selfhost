package auth

import (
	"context"
	"errors"
	"testing"
	"time"

	"mcgame-server/internal/domain/auth"
	pkgerrors "mcgame-server/pkg/errors"

	"github.com/google/uuid"
	"go.uber.org/zap"
)

func TestSignInsWaitForAFreeCheckAndGiveUp(t *testing.T) {
	service := NewService(nil, nil, zap.NewNop())
	account := &auth.Account{PasswordHash: "0123456789abcdef0123456789abcdef"}
	for range cap(service.checks) {
		service.checks <- struct{}{}
	}
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Millisecond)
	defer cancel()
	if _, err := service.checkPassword(ctx, account, account.PasswordHash); !errors.Is(err, pkgerrors.ErrRateLimited) {
		t.Fatalf("a check started although all were busy: %v", err)
	}
	<-service.checks
	if ok, err := service.checkPassword(context.Background(), account, account.PasswordHash); err != nil || !ok {
		t.Fatalf("right password: %v %v", ok, err)
	}
}

func TestRightPasswordIsRememberedUntilItChanges(t *testing.T) {
	service := NewService(nil, nil, zap.NewNop())
	password := "0123456789abcdef0123456789abcdef"
	account := &auth.Account{ID: uuid.New(), PasswordHash: password}
	if ok, _ := service.checkPassword(context.Background(), account, password); !ok {
		t.Fatal("right password refused")
	}
	now := time.Now()
	changed := &auth.Account{ID: account.ID, PasswordHash: "ffffffffffffffffffffffffffffffff"}
	for name, c := range map[string]struct {
		account  *auth.Account
		password string
		at       time.Time
		want     bool
	}{
		"same":     {account, password, now, true},
		"wrong":    {account, "x", now, false},
		"changed":  {changed, password, now, false},
		"too late": {account, password, now.Add(passwordRemembered + time.Second), false},
	} {
		if got := service.passwords.knows(c.account, c.password, c.at); got != c.want {
			t.Errorf("%s: %v", name, got)
		}
	}
}
