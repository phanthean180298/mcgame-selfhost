package fairy

import (
	"context"
	"errors"
	"testing"

	domainchar "mcgame-server/internal/domain/character"
)

func TestAutoRiseEndsWithTheCultivationsOfTheDay(t *testing.T) {
	ctx := context.Background()
	svc, repo, chars, _, _ := newTestService(&domainchar.Character{ID: 1, Gold: 1_000_000})
	seedFairy(t, repo, 1, newFairy(5))
	for tries := 0; ; tries++ {
		view, err := svc.AutoRise(ctx, 1, 5)
		if errors.Is(err, ErrNoCultivations) && tries == dailyCultivations {
			return
		}
		if err != nil || tries > dailyCultivations {
			t.Fatalf("after %d tries: %+v %v", tries, view, err)
		}
		had := chars.chars[1].Gold
		if _, err := svc.GrowUp(ctx, 1, 5, GrowTypeGold); err != nil || had-chars.chars[1].Gold != view.Price {
			t.Fatalf("paid %d %v", had-chars.chars[1].Gold, err)
		}
	}
}
