// Tests for the rules of mails with things: what may be sent, who is told, and that nobody pays unasked.
package mail

import (
	"context"
	"errors"
	"slices"
	"testing"

	"mcgame-server/internal/domain/pet"
)

func newParcelService(store *fakeStore) (*Service, *fakeNotifier) {
	service, granter := newTestService(store)
	notifier := &fakeNotifier{}
	service.SetSpender(granter)
	service.SetNotifier(notifier)
	return service, notifier
}

func TestSendParcel_ChecksTheAmounts(t *testing.T) {
	for name, tc := range map[string]struct {
		parcel Parcel
		want   error
	}{
		"nothing but a price": {Parcel{CodGold: 5}, ErrNothingSent},
		"too much":            {Parcel{Money: MaxParcelMoney + 1}, ErrInvalidGift},
		"negative":            {Parcel{ItemID: 3, CodMoney: -1}, ErrInvalidGift},
		"thing and pet":       {Parcel{ItemID: 3, PetID: 4}, ErrInvalidGift},
		"thing with a price":  {Parcel{ItemID: 3, CodMoney: 10}, nil},
	} {
		store := &fakeStore{}
		service, notifier := newParcelService(store)
		_, _, err := service.SendParcel(context.Background(), 1, " Bạn ", "", "", tc.parcel)
		if !errors.Is(err, tc.want) {
			t.Errorf("%s: %v, want %v", name, err, tc.want)
		}
		if tc.want == nil && (store.parcel != tc.parcel || !slices.Equal(notifier.asked, []int64{2})) {
			t.Errorf("%s: stored %+v, told %v", name, store.parcel, notifier.asked)
		}
	}
}

func TestClaim_AsksBeforePaying(t *testing.T) {
	store := &fakeStore{mails: map[int64]*Mail{5: {ID: 5, SenderID: 4, RecipientID: 1, CodMoney: 30, CodGold: 2, Kept: Kept{Pet: &pet.Pet{ID: 7}}}}}
	service, notifier := newParcelService(store)
	granter := service.granter.(*fakeGranter)
	if _, _, err := service.Claim(context.Background(), 1, 5, false); !errors.Is(err, ErrPayment) || len(granter.given) != 0 {
		t.Fatalf("not confirmed: %v, given %+v", err, granter.given)
	}
	if _, _, err := service.Claim(context.Background(), 1, 5, true); err != nil {
		t.Fatal(err)
	}
	given := granter.given[0]
	if given.CostMoney != 30 || given.CostGold != 2 || given.Pet == nil || given.Pet.ID != 7 {
		t.Fatalf("given %+v", given)
	}
	if !slices.Equal(notifier.asked, []int64{4}) {
		t.Fatalf("told %v, want the sender", notifier.asked)
	}
}

func TestReturned_TellsTheSender(t *testing.T) {
	store := &fakeStore{late: []Delivery{{MailID: 6, RecipientID: 5}}}
	service, notifier := newParcelService(store)
	if err := service.returnExpired(context.Background()); err != nil {
		t.Fatal(err)
	}
	if deleted, err := service.Delete(context.Background(), 1, []int64{2}); err != nil || !slices.Equal(deleted, []int64{2}) {
		t.Fatalf("deleted %v, %v", deleted, err)
	}
	if !slices.Equal(notifier.asked, []int64{5, 3}) {
		t.Fatalf("told %v", notifier.asked)
	}
}
