package warsprite

import (
	"context"
	"testing"

	domainchar "mcgame-server/internal/domain/character"
	domainwsp "mcgame-server/internal/domain/warsprite"
)

func TestAutoRisePriceIsWhatIsPaid(t *testing.T) {
	ctx := context.Background()
	char := &domainchar.Character{ID: 7, Gold: 5000}
	svc, repo, _ := newSvc(t, char)
	for level, price := range []int64{350, 420} {
		view, err := svc.AutoRise(ctx, 7, domainwsp.KindWarSprite, 1)
		if err != nil || view.Level != level || view.Price != price || view.Done() {
			t.Fatalf("level %d: %+v %v", level, view, err)
		}
		had := char.Gold
		if level == 0 {
			if _, err := svc.Upgrade(ctx, 7, domainwsp.KindWarSprite, 1, true); err != nil || had-char.Gold != price {
				t.Fatalf("paid %d %v", had-char.Gold, err)
			}
		}
	}
	state := domainwsp.Default()
	_ = state.Set(domainwsp.KindWarSprite, 1, 1110)
	repo.state = state.Encode()
	if view, err := svc.AutoRise(ctx, 7, domainwsp.KindWarSprite, 1); err != nil || !view.Done() {
		t.Fatalf("top: %+v %v", view, err)
	}
}
