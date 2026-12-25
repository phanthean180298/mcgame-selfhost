package donate

import (
	"context"
	"errors"
	"testing"

	"mcgame-server/internal/application/mail"
	"mcgame-server/internal/domain/grant"
	"mcgame-server/internal/domain/item"
)

type fakeStore struct {
	state State
	err   error
	calls int
}

func (f *fakeStore) State(context.Context, int64) (*State, error) { return &f.state, nil }
func (f *fakeStore) History(context.Context, int64, int) ([]Entry, error) {
	return nil, nil
}
func (f *fakeStore) Exchange(context.Context, int64, int64, int64, string) error {
	f.calls++
	return f.err
}
func (f *fakeStore) Buy(context.Context, Purchase, []*item.Item) error {
	f.calls++
	return f.err
}
func (f *fakeStore) ClaimMilestone(context.Context, int64, int64) ([]int64, error) {
	f.calls++
	return []int64{4, 5}, f.err
}

type fakeGranter struct{ gold int64 }

func (f *fakeGranter) Grant(ctx context.Context, assets grant.Assets, store grant.StoreFunc) (*grant.Outcome, error) {
	if err := store(ctx, assets.Items); err != nil {
		return nil, err
	}
	f.gold += assets.Gold
	return &grant.Outcome{Items: assets.Items, Gold: f.gold}, nil
}

type fakeItems struct{ built, granted int }

func (f *fakeItems) BuildGrantItems(id int, _ item.ItemType, count int, _ bool) ([]*item.Item, error) {
	if id != 7 {
		return nil, errors.New("unknown item")
	}
	f.built = count
	if count > 1000 {
		return make([]*item.Item, maxGiftStacks+1), nil
	}
	return []*item.Item{{TemplateID: id}}, nil
}
func (f *fakeItems) OnItemsGranted(context.Context, int64, []*item.Item) { f.granted++ }

type fakeMailer struct{ sent int }

func (f *fakeMailer) Announce(context.Context, mail.Delivery) { f.sent++ }

func newTestService() (*Service, *fakeStore, *fakeGranter, *fakeItems, *fakeMailer) {
	store := &fakeStore{state: State{Enabled: true, GoldPerCoin: 10,
		Goods:      []Good{{ID: 1, TemplateID: 7, Count: 2, Price: 30}, {ID: 2, TemplateID: 99, Count: 1, Price: 30}},
		Milestones: []Milestone{{ID: 1, Items: []GiftItem{{ID: 7, Count: 1}}}, {ID: 2, Items: []GiftItem{{ID: 99, Count: 1}}}, {ID: 3, Items: []GiftItem{{ID: 7, Count: 2000}}}}}}
	granter, items, mailer := &fakeGranter{}, &fakeItems{}, &fakeMailer{}
	return NewService(store, granter, items, mailer), store, granter, items, mailer
}

func TestExchange_GivesTenGoldForACoinAndNothingOnARepeat(t *testing.T) {
	service, store, granter, _, _ := newTestService()
	outcome, gold, err := service.Exchange(context.Background(), 1, 25, "request-1")
	if err != nil || gold != 250 || outcome.Gold != 250 {
		t.Fatalf("gold %d, %+v, %v", gold, outcome, err)
	}
	store.err = ErrRepeated
	outcome, gold, err = service.Exchange(context.Background(), 1, 25, "request-1")
	if err != nil || outcome != nil || gold != 0 || granter.gold != 250 {
		t.Fatalf("repeat gave %d more, %+v, %v", gold, outcome, err)
	}
}

func TestExchange_RefusesBadAmountsBeforeTheStore(t *testing.T) {
	service, store, _, _, _ := newTestService()
	for _, coin := range []int64{0, -1, MaxExchange + 1} {
		if _, _, err := service.Exchange(context.Background(), 1, coin, "request-1"); !errors.Is(err, ErrInvalid) {
			t.Errorf("%d coin: %v", coin, err)
		}
	}
	if _, _, err := service.Exchange(context.Background(), 1, 5, "short"); !errors.Is(err, ErrInvalid) {
		t.Errorf("short request: %v", err)
	}
	if store.calls != 0 {
		t.Fatal("the store was asked")
	}
}

func TestBuy_BuildsTheWholeAmountAndTellsTheQuests(t *testing.T) {
	service, store, _, items, _ := newTestService()
	purchase := Purchase{CharacterID: 1, GoodID: 1, Quantity: 3, Price: 30, Request: "request-1"}
	if _, err := service.Buy(context.Background(), purchase); err != nil || items.built != 6 || items.granted != 1 {
		t.Fatalf("built %d, granted %d, %v", items.built, items.granted, err)
	}
	store.err = ErrRepeated
	if outcome, err := service.Buy(context.Background(), purchase); outcome != nil || err != nil || items.granted != 1 {
		t.Fatalf("repeat: %+v, %v", outcome, err)
	}
	store.err, store.calls = nil, 0
	for id, want := range map[int64]error{2: ErrBadGift, 3: ErrClosed} {
		purchase.GoodID = id
		if _, err := service.Buy(context.Background(), purchase); !errors.Is(err, want) {
			t.Errorf("good %d: %v, want %v", id, err, want)
		}
	}
	if store.calls != 0 {
		t.Fatal("the store was asked")
	}
}

func TestClaimMilestone_SendsMailsOnlyForGiftsItCanGive(t *testing.T) {
	service, store, _, _, mailer := newTestService()
	if err := service.ClaimMilestone(context.Background(), 1, 1); err != nil || mailer.sent != 2 {
		t.Fatalf("sent %d, %v", mailer.sent, err)
	}
	for _, id := range []int64{2, 3} {
		if err := service.ClaimMilestone(context.Background(), 1, id); !errors.Is(err, ErrBadGift) || store.calls != 1 {
			t.Fatalf("milestone %d, a gift that cannot be given or carried: %v", id, err)
		}
	}
}

func TestSwitchedOff_HidesEverything(t *testing.T) {
	service, store, _, _, _ := newTestService()
	store.state.Enabled = false
	state, err := service.State(context.Background(), 1)
	if err != nil || state.Enabled || len(state.Goods) != 0 || len(state.Milestones) != 0 {
		t.Fatalf("%+v, %v", state, err)
	}
	_, _, exchangeErr := service.Exchange(context.Background(), 1, 1, "request-1")
	_, buyErr := service.Buy(context.Background(), Purchase{GoodID: 1, Quantity: 1, Price: 30, Request: "request-1"})
	for _, err := range []error{exchangeErr, buyErr, service.ClaimMilestone(context.Background(), 1, 1)} {
		if !errors.Is(err, ErrOff) {
			t.Error(err)
		}
	}
}
