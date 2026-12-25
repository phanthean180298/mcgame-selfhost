package watch

import (
	"context"
	"errors"
	"testing"
	"time"

	"go.uber.org/zap"

	"mcgame-server/internal/application/mail"
	"mcgame-server/internal/domain/watch"
)

type fakeStore struct {
	alerts   []string
	limits   []int
	letters  []Letter
	sent     []int64
	failSent bool
}

func (f *fakeStore) PassedAddresses(context.Context) (map[string]bool, error) { return nil, nil }
func (f *fakeStore) RaiseAlert(_ context.Context, kind, account string, _ int, _ []byte) error {
	f.alerts = append(f.alerts, kind+":"+account)
	return nil
}
func (f *fakeStore) CheckAddresses(_ context.Context, accounts int) (int, error) {
	f.limits = append(f.limits, accounts)
	return 0, nil
}
func (f *fakeStore) ClaimLetters(context.Context) ([]Letter, error) { return f.letters, nil }
func (f *fakeStore) LetterSent(_ context.Context, id int64) error {
	if f.failSent {
		return errors.New("the database is away")
	}
	f.sent = append(f.sent, id)
	return nil
}

type fakePlayers []watch.Player

func (f fakePlayers) TakeRhythms() []watch.Player { return f }

type fakeMailer struct{ references []string }

func (f *fakeMailer) SendCampaign(_ context.Context, c mail.Campaign, toEveryone bool) (int64, bool, error) {
	if toEveryone || len(c.RecipientIDs) != 1 || c.Money != 0 || c.Gold != 0 || c.TemplateID != 0 {
		return 0, false, errors.New("a warning goes to one player and carries nothing")
	}
	f.references = append(f.references, c.Reference)
	return 1, true, nil
}

func service(store *fakeStore, mailer *fakeMailer, settings Settings, players ...watch.Player) *Service {
	s := NewService(store, fakePlayers(players), mailer, func() Settings { return settings }, zap.NewNop())
	at := time.Date(2026, 12, 26, 8, 0, 0, 0, time.UTC)
	s.now = func() time.Time { at = at.Add(watch.Round); return at }
	return s
}

func TestRound_ReportsAClickerAndLeavesOthers(t *testing.T) {
	store := &fakeStore{}
	s := service(store, &fakeMailer{}, Settings{AddressAccounts: 5, LongHours: 16, Score: 60},
		watch.Player{AccountID: "clicker", Window: watch.Window{Calls: 200, Method: "clickNpc", Pauses: 200, Pause: time.Second, Steady: 1}},
		watch.Player{AccountID: "auto", Window: watch.Window{Calls: 200, Method: "clickNpc", Pauses: 200, Pause: time.Second, Steady: 0.2}})
	for range 4 {
		s.Round(context.Background())
	}
	if len(store.alerts) != 1 || store.alerts[0] != "bot:clicker" {
		t.Fatalf("alerts %v", store.alerts)
	}
	if len(store.limits) != 4 || store.limits[0] != 5 {
		t.Fatalf("limits %v", store.limits)
	}
}

func TestRound_ZeroTurnsTheAddressCheckOff(t *testing.T) {
	store := &fakeStore{}
	service(store, &fakeMailer{}, Settings{}).Round(context.Background())
	if len(store.limits) != 0 {
		t.Fatalf("limits %v", store.limits)
	}
}

func TestRound_ALetterNotMarkedKeepsItsReference(t *testing.T) {
	store, mailer := &fakeStore{letters: []Letter{{ID: 7, CharacterID: 9, Subject: "s", Text: "t"}}, failSent: true}, &fakeMailer{}
	s := service(store, mailer, Settings{})
	s.Round(context.Background())
	store.failSent = false
	s.Round(context.Background())
	if len(mailer.references) != 2 || mailer.references[0] != mailer.references[1] || len(store.sent) != 1 {
		t.Fatalf("references %v, sent %v", mailer.references, store.sent)
	}
}
