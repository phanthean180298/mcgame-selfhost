package stoneseal

import (
	"context"
	"testing"

	domainchar "mcgame-server/internal/domain/character"
)

func TestAutoRisePriceIsWhatIsPaid(t *testing.T) {
	ctx := context.Background()
	svc, chars, _ := newTestService(&domainchar.Character{ID: 1, Gold: 10000})
	for steps := 0; ; steps++ {
		view, err := svc.AutoRise(ctx, 1, 3)
		if err != nil {
			t.Fatal(err)
		}
		if view.Done() {
			if steps != MaxSealLevel-FirstSealLevel {
				t.Fatalf("done after %d steps", steps)
			}
			return
		}
		had := chars.chars[1].Gold
		if _, err := svc.Succinct(ctx, 1, 3, PayModeGold); err != nil || had-chars.chars[1].Gold != view.Price {
			t.Fatalf("level %d paid %d, price %d, %v", view.Level, had-chars.chars[1].Gold, view.Price, err)
		}
	}
}
