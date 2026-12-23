package playtime

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
	"go.uber.org/zap"

	"mcgame-server/internal/domain/identity"
	pkgerrors "mcgame-server/pkg/errors"
)

type world struct {
	now    time.Time
	births map[uuid.UUID]string
	played map[uuid.UUID]int
	online map[string]struct{}
	told   []string
	ended  chan string
	rules  Rules
	broken bool
}

func (w *world) SealedIdentity(_ context.Context, id uuid.UUID) ([]byte, error) {
	return []byte(w.births[id]), nil
}

func (w *world) Open(_ uuid.UUID, sealed []byte) (identity.Identity, error) {
	return identity.Identity{PlayerBirthDate: string(sealed)}, nil
}

func (w *world) PlayTime(_ context.Context, id uuid.UUID) (int, error) { return w.played[id], nil }

func (w *world) AddPlayTime(_ context.Context, seconds map[uuid.UUID]int) (map[uuid.UUID]int, error) {
	if w.broken {
		return nil, errors.New("down")
	}
	totals := map[uuid.UUID]int{}
	for id, s := range seconds {
		w.played[id] += s
		totals[id] = w.played[id]
	}
	return totals, nil
}

func (w *world) OnlineAccounts() map[string]struct{} { return w.online }
func (w *world) TellAccount(_, text string)          { w.told = append(w.told, text) }
func (w *world) EndPlayTime(id string)               { w.ended <- id }

func setUp(births ...string) (*world, *Tracker, []uuid.UUID) {
	w := &world{
		now: time.Date(2026, 12, 23, 10, 0, 0, 0, time.UTC), births: map[uuid.UUID]string{}, played: map[uuid.UUID]int{},
		online: map[string]struct{}{}, ended: make(chan string, 4), rules: Rules{MinorSeconds: 3600},
	}
	ids := make([]uuid.UUID, len(births))
	for i, birth := range births {
		ids[i] = uuid.New()
		w.births[ids[i]] = birth
		w.online[ids[i].String()] = struct{}{}
	}
	t := NewTracker(w, w, w, func() Rules { return w.rules }, zap.NewNop())
	t.now = func() time.Time { return w.now }
	return w, t, ids
}

func (w *world) pass(t *Tracker, d time.Duration) {
	for end := w.now.Add(d); w.now.Before(end); {
		w.now = w.now.Add(Round)
		t.Count(context.Background())
	}
}

func TestMinorIsSentAwayAtTheLimitAndNotLetBackIn(t *testing.T) {
	w, tracker, ids := setUp("2012-01-01")
	ctx := context.Background()
	if err := tracker.Admit(ctx, ids[0].String()); err != nil {
		t.Fatal(err)
	}
	w.pass(tracker, 59*time.Minute)
	if len(w.ended) != 0 || len(w.told) != 2 {
		t.Fatalf("ended %d, told %q", len(w.ended), w.told)
	}
	w.pass(tracker, time.Minute)
	select {
	case <-w.ended:
	case <-time.After(time.Second):
		t.Fatal("still playing after 60 minutes")
	}
	if err := tracker.Admit(ctx, ids[0].String()); !errors.Is(err, pkgerrors.ErrPlayTimeOver) {
		t.Fatalf("let back in: %v", err)
	}
	w.played[ids[0]] = 0
	if err := tracker.Admit(ctx, ids[0].String()); err != nil {
		t.Fatalf("a new day: %v", err)
	}
}

func TestAdultIsWarnedEvery30MinutesAndStays(t *testing.T) {
	w, tracker, ids := setUp("1990-01-01")
	_ = tracker.Admit(context.Background(), ids[0].String())
	w.pass(tracker, 4*time.Hour)
	if len(w.told) != 8 || len(w.ended) != 0 || !strings.Contains(w.told[0], "180 phút một ngày") {
		t.Fatalf("told %d, ended %d", len(w.told), len(w.ended))
	}
}

func TestShortVisitsAreCounted(t *testing.T) {
	w, tracker, ids := setUp("2012-01-01")
	id := ids[0].String()
	for range 10 {
		w.online[id] = struct{}{}
		_ = tracker.Admit(context.Background(), id)
		w.now = w.now.Add(29 * time.Second)
		delete(w.online, id)
		_ = tracker.Admit(context.Background(), id)
		tracker.Count(context.Background())
	}
	if w.played[ids[0]] != 290 {
		t.Fatalf("counted %d seconds", w.played[ids[0]])
	}
}

func TestIdentityRequired(t *testing.T) {
	w, tracker, ids := setUp("")
	if err := tracker.Admit(context.Background(), ids[0].String()); err != nil {
		t.Fatalf("not required: %v", err)
	}
	w.rules.IdentityRequired = true
	if err := tracker.Admit(context.Background(), ids[0].String()); !errors.Is(err, pkgerrors.ErrIdentityRequired) {
		t.Fatalf("required: %v", err)
	}
}

func TestTimeIsKeptWhenTheDatabaseIsDown(t *testing.T) {
	w, tracker, ids := setUp("1990-01-01")
	_ = tracker.Admit(context.Background(), ids[0].String())
	w.broken = true
	w.pass(tracker, 5*time.Minute)
	w.broken = false
	w.pass(tracker, Round)
	if w.played[ids[0]] != 330 {
		t.Fatalf("counted %d seconds", w.played[ids[0]])
	}
}
