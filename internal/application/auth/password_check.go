// Checking a password costs about 60 ms of CPU on purpose. When many players sign in at once, for
// example after a restart, only half of the processors check passwords, so the players already in
// the game keep theirs. A sign-in that waits longer than the browser would is refused: checking it
// would only delay the people behind it.
// The last right password of an account is remembered for a while as a keyed digest, in memory only,
// so phones that lose the network and players who ask again from the waiting line cost nothing. The
// key is new at every start, and a changed password no longer matches.
package auth

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"sync"
	"time"

	"mcgame-server/internal/domain/auth"
	pkgerrors "mcgame-server/pkg/errors"

	"github.com/google/uuid"
)

const (
	longestPasswordWait = 10 * time.Second
	passwordRemembered  = 30 * time.Minute
)

type rightPassword struct {
	digest []byte
	until  time.Time
}

type passwordMemory struct {
	mu    sync.Mutex
	key   []byte
	right map[uuid.UUID]rightPassword
	swept time.Time
}

func newPasswordMemory() *passwordMemory {
	key := make([]byte, sha256.Size)
	_, _ = rand.Read(key)
	return &passwordMemory{key: key, right: map[uuid.UUID]rightPassword{}}
}

func (m *passwordMemory) digest(account *auth.Account, password string) []byte {
	mac := hmac.New(sha256.New, m.key)
	mac.Write([]byte(account.PasswordHash))
	mac.Write([]byte{0})
	mac.Write([]byte(password))
	return mac.Sum(nil)
}

func (m *passwordMemory) knows(account *auth.Account, password string, now time.Time) bool {
	m.mu.Lock()
	known, ok := m.right[account.ID]
	m.mu.Unlock()
	return ok && now.Before(known.until) && hmac.Equal(known.digest, m.digest(account, password))
}

func (m *passwordMemory) remember(account *auth.Account, password string, now time.Time) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if now.Sub(m.swept) > passwordRemembered {
		m.swept = now
		for id, known := range m.right {
			if now.After(known.until) {
				delete(m.right, id)
			}
		}
	}
	m.right[account.ID] = rightPassword{digest: m.digest(account, password), until: now.Add(passwordRemembered)}
}

func (s *Service) checkPassword(ctx context.Context, account *auth.Account, password string) (bool, error) {
	if s.passwords.knows(account, password, time.Now()) {
		return true, nil
	}
	ctx, cancel := context.WithTimeout(ctx, longestPasswordWait)
	defer cancel()
	select {
	case s.checks <- struct{}{}:
		defer func() { <-s.checks }()
	case <-ctx.Done():
		return false, pkgerrors.ErrRateLimited
	}
	if !account.CheckPassword(password) {
		return false, nil
	}
	s.passwords.remember(account, password, time.Now())
	return true, nil
}
