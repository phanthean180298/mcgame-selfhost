// Tests for the mail rules that do not need a database.
package mail

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"mcgame-server/internal/domain/grant"
	"mcgame-server/internal/domain/item"

	"go.uber.org/zap"
)

type fakeStore struct {
	mails     map[int64]*Mail
	subject   string
	text      string
	campaign  Campaign
	batches   int
	claimErr  error
	parcel    Parcel
	late      []Delivery
	delivered int
}

func (f *fakeStore) List(_ context.Context, recipientID, mailID int64, _ int) ([]*Mail, error) {
	if m := f.mails[mailID]; m != nil && m.RecipientID == recipientID {
		copied := *m
		return []*Mail{&copied}, nil
	}
	return nil, nil
}

func (f *fakeStore) SendPlayer(_ context.Context, _ int64, _, subject, text string) (*Sent, error) {
	f.subject, f.text = subject, text
	return &Sent{MailID: 1, RecipientID: 2}, nil
}

func (f *fakeStore) MarkRead(context.Context, int64, int64) (time.Time, error) {
	return time.Now(), nil
}

func (f *fakeStore) Delete(_ context.Context, ids []int64, _ int64) ([]int64, []Delivery, error) {
	return ids, []Delivery{{MailID: 8, RecipientID: 3}}, nil
}

func (f *fakeStore) SendParcel(_ context.Context, _ int64, _, subject, _ string, parcel Parcel, _ grant.Taken) (*Sent, error) {
	f.subject, f.parcel = subject, parcel
	return &Sent{MailID: 1, RecipientID: 2}, nil
}

func (f *fakeStore) Claim(_ context.Context, m *Mail, _ []*item.Item) (*Delivery, error) {
	if f.claimErr != nil {
		return nil, f.claimErr
	}
	f.mails[m.ID].Claimed = true
	if m.CodMoney > 0 {
		return &Delivery{MailID: 9, RecipientID: m.SenderID}, nil
	}
	return nil, nil
}

func (f *fakeStore) ReturnExpired(context.Context, int) ([]Delivery, error) {
	late := f.late
	f.late = nil
	return late, nil
}

func (f *fakeStore) CreateCampaign(_ context.Context, campaign Campaign) (int64, bool, error) {
	f.campaign = campaign
	return 1, true, nil
}

func (f *fakeStore) DeliverCampaign(context.Context, int64, int) ([]Delivery, bool, error) {
	f.delivered++
	return nil, f.delivered >= f.batches, nil
}

func (f *fakeStore) UnfinishedCampaigns(context.Context) ([]int64, error) { return []int64{1}, nil }

type fakeGranter struct{ given []grant.Assets }

func (f *fakeGranter) Grant(ctx context.Context, assets grant.Assets, store grant.StoreFunc) (*grant.Outcome, error) {
	if err := store(ctx, assets.Items); err != nil {
		return nil, err
	}
	f.given = append(f.given, assets)
	return &grant.Outcome{Items: assets.Items}, nil
}

func (f *fakeGranter) Spend(ctx context.Context, _ grant.Spend, store grant.SpendStore) (*grant.Taken, error) {
	taken := grant.Taken{}
	return &taken, store(ctx, taken)
}

type fakeNotifier struct{ asked []int64 }

func (f *fakeNotifier) IsOnline(id int64) bool { f.asked = append(f.asked, id); return false }
func (f *fakeNotifier) NotifyMail(*Mail)       {}

type fakeBuilder struct{}

func (fakeBuilder) BuildGrantItems(templateID int, itemType item.ItemType, count int, _ bool) ([]*item.Item, error) {
	it := item.NewItem(0, templateID, itemType, item.SlotTypeBag, 0)
	it.StackCount = count
	return []*item.Item{it}, nil
}

func (fakeBuilder) OnItemsGranted(context.Context, int64, []*item.Item) {}

func newTestService(store *fakeStore) (*Service, *fakeGranter) {
	granter := &fakeGranter{}
	return NewService(store, granter, fakeBuilder{}, zap.NewNop()), granter
}

func TestSend_CleansAndLimitsText(t *testing.T) {
	store := &fakeStore{}
	service, _ := newTestService(store)
	if _, err := service.Send(context.Background(), 1, "Bạn", " chào\x00\n ", "dòng 1\r\ndòng 2\x07"); err != nil {
		t.Fatal(err)
	}
	if store.subject != "chào" || strings.ContainsAny(store.text, "\x00\x07\r") || !strings.Contains(store.text, "dòng 2") {
		t.Fatalf("stored %q / %q", store.subject, store.text)
	}
	for name, tc := range map[string]struct{ to, subject, text string }{
		"empty":        {"Bạn", " ", "\n"},
		"long subject": {"Bạn", strings.Repeat("ạ", MaxSubjectRunes+1), "x"},
		"long text":    {"Bạn", "x", strings.Repeat("ạ", MaxTextRunes+1)},
		"no recipient": {" ", "x", "x"},
		"null in name": {"a\x00b", "x", "x"},
	} {
		if _, err := service.Send(context.Background(), 1, tc.to, tc.subject, tc.text); !IsRefusal(err) {
			t.Errorf("%s: error = %v", name, err)
		}
	}
}

func TestClaim_GivesOnce(t *testing.T) {
	store := &fakeStore{mails: map[int64]*Mail{5: {ID: 5, RecipientID: 1, Money: 10, TemplateID: 7, StackCount: 3}}}
	service, granter := newTestService(store)
	if _, _, err := service.Claim(context.Background(), 1, 5, false); err != nil {
		t.Fatal(err)
	}
	if _, _, err := service.Claim(context.Background(), 1, 5, false); !errors.Is(err, ErrClaimed) {
		t.Fatalf("second claim: %v", err)
	}
	if _, _, err := service.Claim(context.Background(), 2, 5, false); !errors.Is(err, ErrGone) {
		t.Fatalf("claim by another player: %v", err)
	}
	if len(granter.given) != 1 || granter.given[0].Money != 10 || granter.given[0].Items[0].StackCount != 3 {
		t.Fatalf("given %+v", granter.given)
	}
}

func TestSendCampaign_ChecksTheGift(t *testing.T) {
	store := &fakeStore{}
	service, _ := newTestService(store)
	valid := Campaign{Reference: "r", Subject: "s", RecipientIDs: []int64{3, 2, 3}}
	if _, _, err := service.SendCampaign(context.Background(), valid, false); err != nil || len(store.campaign.RecipientIDs) != 2 {
		t.Fatalf("recipients = %v, %v", store.campaign.RecipientIDs, err)
	}
	if _, _, err := service.SendCampaign(context.Background(), valid, true); err != nil || store.campaign.RecipientIDs != nil {
		t.Fatalf("everyone = %v, %v", store.campaign.RecipientIDs, err)
	}
	for name, change := range map[string]func(*Campaign){
		"negative money": func(c *Campaign) { c.Money = -1 },
		"too much gold":  func(c *Campaign) { c.Gold = MaxCampaignGold + 1 },
		"no count":       func(c *Campaign) { c.TemplateID = 7 },
		"no reference":   func(c *Campaign) { c.Reference = " " },
		"no recipients":  func(c *Campaign) { c.RecipientIDs = nil },
		"negative id":    func(c *Campaign) { c.RecipientIDs = []int64{-1, 2} },
		"no subject":     func(c *Campaign) { c.Subject = "" },
	} {
		campaign := valid
		change(&campaign)
		if _, _, err := service.SendCampaign(context.Background(), campaign, false); err == nil {
			t.Errorf("%s was accepted", name)
		}
	}
}

func TestDeliverPending_RunsUntilFinished(t *testing.T) {
	store := &fakeStore{batches: 3}
	service, _ := newTestService(store)
	if err := service.deliverPending(context.Background()); err != nil || store.delivered != 3 {
		t.Fatalf("batches = %d, %v", store.delivered, err)
	}
}
