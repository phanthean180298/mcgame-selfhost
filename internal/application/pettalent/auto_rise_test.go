package pettalent

import (
	"context"
	"testing"

	domainchar "mcgame-server/internal/domain/character"
)

func TestAutoRisePriceIsWhatIsPaid(t *testing.T) {
	ctx := context.Background()
	svc, chars, _ := newSvc(&domainchar.Character{ID: 1, Gold: 1000}, newFakeGameData(slotRec(2, 10001, 1, 480)))
	view, err := svc.AutoRise(ctx, 1, 10001)
	if err != nil || view.Price != 33 || view.Level != 0 {
		t.Fatalf("%+v %v", view, err)
	}
	if _, err := svc.UpTalentSlotLv(ctx, 1, 10001, true); err != nil || chars.chars[1].Gold != 1000-view.Price {
		t.Fatalf("gold %d %v", chars.chars[1].Gold, err)
	}
	if next, _ := svc.AutoRise(ctx, 1, 10001); next.Level != 1 || next.Mark == view.Mark {
		t.Fatalf("after: %+v", next)
	}
}
