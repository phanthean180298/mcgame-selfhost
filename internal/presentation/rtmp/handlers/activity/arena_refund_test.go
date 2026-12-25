package activity

import (
	"context"
	"testing"

	"mcgame-server/internal/application/dongxuan"
	"mcgame-server/internal/application/mail"

	"go.uber.org/zap"
)

type refundMail struct{ sent []mail.Campaign }

func (m *refundMail) SendCampaign(_ context.Context, campaign mail.Campaign, _ bool) (int64, bool, error) {
	m.sent = append(m.sent, campaign)
	return 1, true, nil
}

func TestArenaFee_ReturnsOnceToEverybodyWhoSignedUp(t *testing.T) {
	event, mailer := dongxuan.NewEvent(), &refundMail{}
	event.Restore(7, dongxuan.Red)
	event.Restore(8, dongxuan.Blue)
	h := &Handler{arena: event, prizeMail: mailer, logger: zap.NewNop()}
	h.returnArenaFees(context.Background(), "2026-12-27")
	h.returnArenaFees(context.Background(), "2026-12-27")
	references := map[string]int64{}
	for _, one := range mailer.sent {
		if one.Money != dongxuan.Fee || len(one.RecipientIDs) != 1 {
			t.Fatalf("%+v", one)
		}
		references[one.Reference] = one.RecipientIDs[0]
	}
	if len(references) != 2 || references["arena-fee:2026-12-27:7"] != 7 {
		t.Fatalf("a repeat must use the same reference: %v", references)
	}
}
