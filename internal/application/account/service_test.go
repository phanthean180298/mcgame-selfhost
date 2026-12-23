// Tests for registration, codes, password changes, lockout and bans, with a clock the test moves.
package account

import (
	"context"
	"errors"
	"regexp"
	"testing"
	"time"

	"github.com/google/uuid"
	"go.uber.org/zap"

	appauth "mcgame-server/internal/application/auth"
	domainauth "mcgame-server/internal/domain/auth"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	goodPassword = "mat-khau-tot"
	testPhone    = "0912345678"
	testIP       = "10.0.0.1"
	lockAttempts = 3
	lockWindow   = 15 * time.Minute
)

type entry struct {
	value   []byte
	count   int64
	expires time.Time
}

type memoryStore struct {
	now     time.Time
	entries map[string]entry
}

func (m *memoryStore) live(key string) (entry, bool) {
	e, ok := m.entries[key]
	return e, ok && m.now.Before(e.expires)
}

func (m *memoryStore) Put(_ context.Context, key string, value []byte, ttl time.Duration) error {
	m.entries[key] = entry{value: value, expires: m.now.Add(ttl)}
	return nil
}

func (m *memoryStore) Read(_ context.Context, key string) ([]byte, bool, error) {
	e, ok := m.live(key)
	return e.value, ok, nil
}

func (m *memoryStore) Take(_ context.Context, key string) (bool, error) {
	_, ok := m.live(key)
	delete(m.entries, key)
	return ok, nil
}

func (m *memoryStore) IncrementInWindow(_ context.Context, key string, ttl time.Duration) (int64, error) {
	e, ok := m.live(key)
	if !ok {
		e = entry{expires: m.now.Add(ttl)}
	}
	e.count++
	m.entries[key] = e
	return e.count, nil
}

func (m *memoryStore) Increment(ctx context.Context, key string, ttl time.Duration) (int64, error) {
	count, _ := m.IncrementInWindow(ctx, key, ttl)
	m.entries[key] = entry{count: count, expires: m.now.Add(ttl)}
	return count, nil
}

func (m *memoryStore) Count(_ context.Context, key string) (int64, error) {
	e, ok := m.live(key)
	if !ok {
		return 0, nil
	}
	return e.count, nil
}

func (m *memoryStore) Reset(_ context.Context, key string) error {
	delete(m.entries, key)
	return nil
}

type memoryAccounts struct {
	byName map[string]domainauth.Account
	phones map[string]string
}

func (m *memoryAccounts) FindByUsername(_ context.Context, name string) (*domainauth.Account, error) {
	a, ok := m.byName[name]
	if !ok {
		return nil, pkgerrors.ErrAccountNotFound
	}
	return &a, nil
}

func (m *memoryAccounts) FindByID(context.Context, uuid.UUID) (*domainauth.Account, error) {
	return nil, pkgerrors.ErrAccountNotFound
}

func (m *memoryAccounts) Create(ctx context.Context, a *domainauth.Account) error {
	return m.Update(ctx, a)
}

func (m *memoryAccounts) Update(_ context.Context, a *domainauth.Account) error {
	m.byName[a.Username] = *a
	return nil
}

func (m *memoryAccounts) ExistsByUsername(_ context.Context, name string) (bool, error) {
	_, ok := m.byName[name]
	return ok, nil
}

func (m *memoryAccounts) UpdateLastLogin(context.Context, uuid.UUID) error { return nil }

func (m *memoryAccounts) Phone(_ context.Context, name string) (string, error) {
	return m.phones[name], nil
}

func (m *memoryAccounts) Register(ctx context.Context, a *domainauth.Account, phone string) (bool, error) {
	if _, ok := m.byName[a.Username]; ok {
		return false, nil
	}
	for _, used := range m.phones {
		if used == phone {
			return false, nil
		}
	}
	m.phones[a.Username] = phone
	return true, m.Update(ctx, a)
}

type memorySessions struct{ domainauth.SessionRepository }

func (memorySessions) DeleteByAccountID(context.Context, uuid.UUID) error { return nil }

type recorder struct {
	texts  []string
	kicked int
}

func (r *recorder) Send(_ context.Context, _, text string) error {
	r.texts = append(r.texts, text)
	return nil
}

func (r *recorder) ForceDisconnectAccount(string, uint32) int {
	r.kicked++
	return 1
}

func (r *recorder) lastCode(t *testing.T) string {
	t.Helper()
	if len(r.texts) == 0 {
		t.Fatal("no code was sent")
	}
	return regexp.MustCompile(`[0-9]{6}`).FindString(r.texts[len(r.texts)-1])
}

type fixture struct {
	*Service
	store    *memoryStore
	accounts *memoryAccounts
	out      *recorder
}

func newFixture() *fixture {
	store := &memoryStore{now: time.Unix(1_700_000_000, 0), entries: map[string]entry{}}
	accounts := &memoryAccounts{byName: map[string]domainauth.Account{}, phones: map[string]string{}}
	auth := appauth.NewService(accounts, memorySessions{}, zap.NewNop())
	auth.SetLoginGuard(appauth.NewLoginGuard(store, func() (int, time.Duration) { return lockAttempts, lockWindow }))
	out := &recorder{}
	return &fixture{NewService(accounts, memorySessions{}, auth, store, out, out, zap.NewNop()), store, accounts, out}
}

func (f *fixture) register(t *testing.T, username, phone string) error {
	t.Helper()
	token, err := f.StartRegistration(context.Background(), Registration{Username: username, Password: goodPassword, Phone: phone}, testIP)
	if err != nil {
		return err
	}
	_, err = f.ConfirmRegistration(context.Background(), token, f.out.lastCode(t))
	return err
}

func (f *fixture) signIn(password string) error {
	return f.SignOutEverywhere(context.Background(), "hocsinh1", password, testIP)
}

func TestRegister_ThenSignInWithTheHashTheGameSends(t *testing.T) {
	f := newFixture()
	if err := f.register(t, "HocSinh1", "+84 912 345 678"); err != nil {
		t.Fatal(err)
	}
	if f.accounts.phones["hocsinh1"] != testPhone {
		t.Fatalf("phone stored as %q", f.accounts.phones["hocsinh1"])
	}
	account := f.accounts.byName["hocsinh1"]
	if !account.CheckPassword(clientPassword(goodPassword)) {
		t.Fatal("the game client could not sign in")
	}
}

func TestRegister_RefusesDuplicateNameAndPhone(t *testing.T) {
	f := newFixture()
	if err := f.register(t, "hocsinh1", testPhone); err != nil {
		t.Fatal(err)
	}
	if err := f.register(t, "HOCSINH1", "0987654321"); !errors.Is(err, ErrTaken) {
		t.Fatalf("duplicate name: %v", err)
	}
	if err := f.register(t, "hocsinh2", testPhone); !errors.Is(err, ErrTaken) {
		t.Fatalf("duplicate phone: %v", err)
	}
}

func TestRegister_RefusesBadInput(t *testing.T) {
	for name, tc := range map[string]struct {
		input Registration
		want  error
	}{
		"short name":           {Registration{"ab", goodPassword, "", testPhone}, ErrUsername},
		"markup in name":       {Registration{"<b>name", goodPassword, "", testPhone}, ErrUsername},
		"short password":       {Registration{"hocsinh1", "1234567", "", testPhone}, ErrPassword},
		"password is the name": {Registration{"hocsinh1", "HocSinh1", "", testPhone}, ErrPassword},
		"bad email":            {Registration{"hocsinh1", goodPassword, "x@", testPhone}, ErrEmail},
		"foreign phone":        {Registration{"hocsinh1", goodPassword, "", "+15551234567"}, ErrPhone},
	} {
		t.Run(name, func(t *testing.T) {
			if _, err := newFixture().StartRegistration(context.Background(), tc.input, testIP); !errors.Is(err, tc.want) {
				t.Fatalf("got %v, want %v", err, tc.want)
			}
		})
	}
}

func TestCode_WrongExpiredReusedAndExhausted(t *testing.T) {
	ctx := context.Background()
	start := func(t *testing.T) (*fixture, string, string) {
		f := newFixture()
		token, err := f.StartRegistration(ctx, Registration{Username: "hocsinh1", Password: goodPassword, Phone: testPhone}, testIP)
		if err != nil {
			t.Fatal(err)
		}
		return f, token, f.out.lastCode(t)
	}
	t.Run("expired", func(t *testing.T) {
		f, token, code := start(t)
		f.store.now = f.store.now.Add(codeTTL)
		if _, err := f.ConfirmRegistration(ctx, token, code); !errors.Is(err, ErrCode) {
			t.Fatal(err)
		}
	})
	t.Run("reused", func(t *testing.T) {
		f, token, code := start(t)
		if _, err := f.ConfirmRegistration(ctx, token, code); err != nil {
			t.Fatal(err)
		}
		if _, err := f.ConfirmRegistration(ctx, token, code); !errors.Is(err, ErrCode) {
			t.Fatal(err)
		}
	})
	t.Run("too many wrong tries", func(t *testing.T) {
		f, token, code := start(t)
		for range maxCodeTries {
			if _, err := f.ConfirmRegistration(ctx, token, "wrong"); !errors.Is(err, ErrCode) {
				t.Fatal(err)
			}
		}
		if _, err := f.ConfirmRegistration(ctx, token, code); !errors.Is(err, ErrCode) {
			t.Fatal("the right code must stop working after too many tries")
		}
	})
	t.Run("sending limit", func(t *testing.T) {
		f, _, _ := start(t)
		var err error
		for range phoneShortLimit {
			_, err = f.StartReset(ctx, "hocsinh1", testPhone, testIP)
		}
		if !errors.Is(err, ErrTooManyCodes) {
			t.Fatal(err)
		}
	})
}

func TestLockout_BlocksRightPasswordUntilItExpires(t *testing.T) {
	f := newFixture()
	if err := f.register(t, "hocsinh1", testPhone); err != nil {
		t.Fatal(err)
	}
	for range lockAttempts {
		if err := f.signIn("wrong"); !errors.Is(err, pkgerrors.ErrInvalidCredentials) {
			t.Fatal(err)
		}
	}
	if err := f.signIn(goodPassword); !errors.Is(err, pkgerrors.ErrTooManyAttempts) {
		t.Fatalf("not locked: %v", err)
	}
	f.store.now = f.store.now.Add(lockWindow)
	if err := f.signIn(goodPassword); err != nil {
		t.Fatalf("still locked after the window: %v", err)
	}
}

func TestLockout_CountsPerAddressAcrossAccounts(t *testing.T) {
	f := newFixture()
	if err := f.register(t, "hocsinh1", testPhone); err != nil {
		t.Fatal(err)
	}
	for i := range lockAttempts * 5 {
		_ = f.SignOutEverywhere(context.Background(), "nobody"+string(rune('a'+i)), "wrong", testIP)
	}
	if err := f.signIn(goodPassword); !errors.Is(err, pkgerrors.ErrTooManyAttempts) {
		t.Fatalf("address not locked: %v", err)
	}
}

func TestBan_BlocksUntilExpiry(t *testing.T) {
	f := newFixture()
	if err := f.register(t, "hocsinh1", testPhone); err != nil {
		t.Fatal(err)
	}
	account := f.accounts.byName["hocsinh1"]
	hour := time.Hour
	account.Ban("cheating", &hour)
	f.accounts.byName["hocsinh1"] = account
	if err := f.signIn(goodPassword); !errors.Is(err, pkgerrors.ErrAccountBanned) {
		t.Fatalf("banned account signed in: %v", err)
	}
	past := time.Now().Add(-time.Minute)
	account.BanExpiry = &past
	f.accounts.byName["hocsinh1"] = account
	if err := f.signIn(goodPassword); err != nil {
		t.Fatalf("expired ban still blocks: %v", err)
	}
}

func TestReset_ChangesPasswordKicksAndHidesUnknownAccounts(t *testing.T) {
	ctx := context.Background()
	f := newFixture()
	if err := f.register(t, "hocsinh1", testPhone); err != nil {
		t.Fatal(err)
	}
	sent := len(f.out.texts)
	if token, err := f.StartReset(ctx, "hocsinh1", "0987654321", testIP); err != nil || token == "" || len(f.out.texts) != sent {
		t.Fatalf("wrong phone must look the same and send nothing: %v", err)
	}
	token, err := f.StartReset(ctx, "hocsinh1", testPhone, testIP)
	if err != nil {
		t.Fatal(err)
	}
	code := f.out.lastCode(t)
	if _, err := f.ConfirmRegistration(ctx, token, code); !errors.Is(err, ErrCode) {
		t.Fatal("a reset code must not confirm a registration")
	}
	if err := f.ConfirmReset(ctx, token, code, "mat-khau-moi"); err != nil {
		t.Fatal(err)
	}
	if f.out.kicked != 1 {
		t.Fatal("open sessions were not closed")
	}
	if err := f.signIn(goodPassword); !errors.Is(err, pkgerrors.ErrInvalidCredentials) {
		t.Fatalf("old password still works: %v", err)
	}
	if err := f.signIn("mat-khau-moi"); err != nil {
		t.Fatal(err)
	}
}
