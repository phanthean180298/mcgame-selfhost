package giftcode

import (
	"context"
	"errors"
	"testing"
	"time"

	"mcgame-server/internal/application/mail"
	"mcgame-server/internal/domain/item"

	"go.uber.org/zap"
)

type fakeStore struct {
	rewards  map[string][]Reward
	redeemed int
}

func (f *fakeStore) Rewards(_ context.Context, code string) ([]Reward, error) {
	return f.rewards[code], nil
}

func (f *fakeStore) Redeem(context.Context, int64, string) ([]int64, error) {
	f.redeemed++
	return []int64{8, 9}, nil
}

type fakeCounter map[string]int64

func (f fakeCounter) Count(_ context.Context, key string) (int64, error) { return f[key], nil }

func (f fakeCounter) Increment(_ context.Context, key string, _ time.Duration) (int64, error) {
	f[key]++
	return f[key], nil
}

type fakeItems struct{}

func (fakeItems) BuildGrantItems(id int, _ item.ItemType, _ int, _ bool) ([]*item.Item, error) {
	if id != 7 {
		return nil, errors.New("unknown item")
	}
	return nil, nil
}

type fakeMailer struct{ sent []int64 }

func (f *fakeMailer) Announce(_ context.Context, d mail.Delivery) { f.sent = append(f.sent, d.MailID) }

func newTestService(rewards map[string][]Reward) (*Service, *fakeStore, *fakeMailer) {
	store, mailer := &fakeStore{rewards: rewards}, &fakeMailer{}
	return NewService(store, fakeCounter{}, fakeItems{}, mailer, zap.NewNop()), store, mailer
}

func TestRedeem_AnnouncesEveryRewardMail(t *testing.T) {
	service, _, mailer := newTestService(map[string][]Reward{"GOOD": {{"silver", 10, 0}, {"item", 2, 7}}})
	if err := service.Redeem(context.Background(), "1", 2, " GOOD "); err != nil {
		t.Fatal(err)
	}
	if len(mailer.sent) != 2 {
		t.Fatalf("announced %v", mailer.sent)
	}
}

func TestRedeem_BlocksGuessingPerAccount(t *testing.T) {
	service, store, _ := newTestService(map[string][]Reward{"GOOD": {{"silver", 10, 0}}})
	for range wrongCodeLimit {
		if err := service.Redeem(context.Background(), "1", 2, "BAD"); !errors.Is(err, ErrUnknown) {
			t.Fatal(err)
		}
	}
	if err := service.Redeem(context.Background(), "1", 3, "GOOD"); !errors.Is(err, ErrTooManyTries) || store.redeemed != 0 {
		t.Fatalf("after the limit: %v, redeemed %d", err, store.redeemed)
	}
	if err := service.Redeem(context.Background(), "2", 4, "GOOD"); err != nil {
		t.Fatalf("another account: %v", err)
	}
}

func TestRedeem_RefusesRewardsItCannotPay(t *testing.T) {
	for name, reward := range map[string]Reward{
		"unsupported type": {"honor", 5, 0},
		"unknown item":     {"item", 1, 99},
		"zero":             {"silver", 0, 0},
		"negative":         {"gold", -1, 0},
		"too much gold":    {"gold", mail.MaxCampaignGold + 1, 0},
	} {
		service, store, _ := newTestService(map[string][]Reward{"X": {{"silver", 1, 0}, reward}})
		if err := service.Redeem(context.Background(), "1", 2, "X"); !errors.Is(err, ErrBadReward) || store.redeemed != 0 {
			t.Errorf("%s: %v, redeemed %d", name, err, store.redeemed)
		}
	}
}
