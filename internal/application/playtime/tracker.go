// Counts play time per account and day, warns every 30 minutes, and ends the day of players under 18
// (Decree 147/2024, article 39). The count lives in the database, so signing in again, another
// character or a restart does not reset it. The day changes at midnight in Vietnam.
// An account seen since the last round is charged for the time in between, so leaving early and
// coming back does not hide minutes.
package playtime

import (
	"context"
	"fmt"
	"sync"
	"time"

	"github.com/google/uuid"
	"go.uber.org/zap"

	"mcgame-server/internal/domain/identity"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	Round        = 30 * time.Second
	warnEvery    = 30 * 60
	lastCall     = 5 * 60
	storeTimeout = 10 * time.Second
)

type Rules struct {
	IdentityRequired bool
	MinorSeconds     int
}

type Store interface {
	SealedIdentity(ctx context.Context, account uuid.UUID) ([]byte, error)
	PlayTime(ctx context.Context, account uuid.UUID) (int, error)
	AddPlayTime(ctx context.Context, seconds map[uuid.UUID]int) (map[uuid.UUID]int, error)
}

type Opener interface {
	Open(account uuid.UUID, sealed []byte) (identity.Identity, error)
}

type Players interface {
	OnlineAccounts() map[string]struct{}
	TellAccount(accountID, text string)
	EndPlayTime(accountID string)
}

type visit struct {
	counted time.Time
	person  *identity.Identity
}

type Tracker struct {
	store   Store
	opener  Opener
	players Players
	rules   func() Rules
	now     func() time.Time
	logger  *zap.Logger

	mu     sync.Mutex
	visits map[uuid.UUID]visit
}

func NewTracker(store Store, opener Opener, players Players, rules func() Rules, logger *zap.Logger) *Tracker {
	return &Tracker{store: store, opener: opener, players: players, rules: rules, now: time.Now, logger: logger, visits: map[uuid.UUID]visit{}}
}

func (t *Tracker) Admit(ctx context.Context, accountID string) error {
	id, err := uuid.Parse(accountID)
	if err != nil {
		return pkgerrors.ErrUnauthorized
	}
	person, err := t.person(ctx, id)
	if err != nil {
		return err
	}
	rules := t.rules()
	if person == nil && rules.IdentityRequired {
		return pkgerrors.ErrIdentityRequired
	}
	if t.isLimited(person, rules) {
		played, err := t.store.PlayTime(ctx, id)
		if err != nil {
			return err
		}
		if played >= rules.MinorSeconds {
			return pkgerrors.ErrPlayTimeOver
		}
	}
	t.mu.Lock()
	defer t.mu.Unlock()
	if _, known := t.visits[id]; !known {
		t.visits[id] = visit{counted: t.now(), person: person}
	}
	return nil
}

func (t *Tracker) person(ctx context.Context, id uuid.UUID) (*identity.Identity, error) {
	sealed, err := t.store.SealedIdentity(ctx, id)
	if err != nil || len(sealed) == 0 {
		return nil, err
	}
	person, err := t.opener.Open(id, sealed)
	if err != nil {
		return nil, err
	}
	return &person, nil
}

func (t *Tracker) isLimited(person *identity.Identity, rules Rules) bool {
	return person != nil && rules.MinorSeconds > 0 && person.IsMinor(t.now())
}

func (t *Tracker) Run(ctx context.Context) {
	ticker := time.NewTicker(Round)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			t.Count(ctx)
		}
	}
}

func (t *Tracker) Count(ctx context.Context) {
	ctx, cancel := context.WithTimeout(ctx, storeTimeout)
	defer cancel()
	online := t.players.OnlineAccounts()
	spent, people := t.collect(online)
	if len(spent) == 0 {
		return
	}
	totals, err := t.store.AddPlayTime(ctx, spent)
	if err != nil {
		t.logger.Error("Play time not stored", zap.Int("accounts", len(spent)), zap.Error(err))
		t.giveBack(spent)
		return
	}
	rules := t.rules()
	for id, total := range totals {
		if _, here := online[id.String()]; here {
			t.react(id.String(), total-spent[id], total, t.isLimited(people[id], rules), rules.MinorSeconds)
		}
	}
}

func (t *Tracker) collect(online map[string]struct{}) (map[uuid.UUID]int, map[uuid.UUID]*identity.Identity) {
	t.mu.Lock()
	defer t.mu.Unlock()
	spent := make(map[uuid.UUID]int, len(t.visits))
	people := make(map[uuid.UUID]*identity.Identity, len(t.visits))
	for id, v := range t.visits {
		seconds := int(t.now().Sub(v.counted) / time.Second)
		if seconds > 0 {
			spent[id], people[id] = seconds, v.person
		}
		if _, here := online[id.String()]; !here {
			delete(t.visits, id)
			continue
		}
		t.visits[id] = visit{counted: v.counted.Add(time.Duration(seconds) * time.Second), person: v.person}
	}
	return spent, people
}

func (t *Tracker) giveBack(spent map[uuid.UUID]int) {
	t.mu.Lock()
	defer t.mu.Unlock()
	for id, seconds := range spent {
		if v, known := t.visits[id]; known {
			t.visits[id] = visit{counted: v.counted.Add(-time.Duration(seconds) * time.Second), person: v.person}
		}
	}
}

func (t *Tracker) react(account string, before, total int, limited bool, limit int) {
	if limited && total >= limit {
		t.players.TellAccount(account, "Bạn đã dùng hết thời gian chơi hôm nay dành cho người dưới 18 tuổi. Hẹn gặp lại bạn vào ngày mai.")
		go t.players.EndPlayTime(account)
		return
	}
	if limited && before < limit-lastCall && total >= limit-lastCall {
		t.players.TellAccount(account, fmt.Sprintf("Còn khoảng %d phút chơi hôm nay.", (limit-total+59)/60))
	}
	if before/warnEvery < total/warnEvery {
		t.players.TellAccount(account, fmt.Sprintf("Hôm nay bạn đã chơi %d phút. Chơi quá 180 phút một ngày sẽ ảnh hưởng xấu đến sức khỏe.", total/60))
	}
}
