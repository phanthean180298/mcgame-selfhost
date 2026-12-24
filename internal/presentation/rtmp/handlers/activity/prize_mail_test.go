// Open-sourced by BaoLT

package activity

import (
	"context"
	"errors"
	"testing"

	"mcgame-server/internal/application/mail"

	"go.uber.org/zap"
)

type fakePrizeMail struct {
	sent []mail.Campaign
	err  error
}

func (f *fakePrizeMail) SendCampaign(_ context.Context, campaign mail.Campaign, _ bool) (int64, bool, error) {
	f.sent = append(f.sent, campaign)
	return 1, true, f.err
}

func TestMailPrize(t *testing.T) {
	post := &fakePrizeMail{}
	h := &Handler{logger: zap.NewNop()}
	if h.mailPrize(context.Background(), 7, 209, 2) {
		t.Fatal("without a mail service nothing can be sent")
	}
	h.SetPrizeMail(post)
	if !h.mailPrize(context.Background(), 7, 209, 2) || !h.mailPrize(context.Background(), 7, 209, 2) {
		t.Fatal("prize not mailed")
	}
	first, second := post.sent[0], post.sent[1]
	if first.TemplateID != 209 || first.StackCount != 2 || !first.IsBound || len(first.RecipientIDs) != 1 || first.RecipientIDs[0] != 7 {
		t.Fatalf("wrong mail: %+v", first)
	}
	if first.Reference == second.Reference {
		t.Fatal("two prizes must not share a reference, or the second is dropped")
	}
	post.err = errors.New("down")
	if h.mailPrize(context.Background(), 7, 209, 2) {
		t.Fatal("a failed mail must be reported")
	}
}
