package prabuff

import (
	"context"
	"errors"
	"testing"

	domainchar "mcgame-server/internal/domain/character"
)

func TestAutoRisePriceIsWhatIsPaid(t *testing.T) {
	ctx := context.Background()
	svc, chars := newTestService(&domainchar.Character{ID: 1, RebirthLvl: 1, Gold: 100})
	view, err := svc.AutoRise(ctx, 1, 1)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := svc.AddPracticeExp(ctx, 1, 1, true); err != nil || chars.chars[1].Gold != 100-view.Price {
		t.Fatalf("gold %d price %d %v", chars.chars[1].Gold, view.Price, err)
	}
	if next, _ := svc.AutoRise(ctx, 1, 1); next.Mark == view.Mark {
		t.Fatal("a try must leave a mark")
	}
	chars.chars[1].RebirthLvl = 0
	if _, err := svc.AutoRise(ctx, 1, 1); !errors.Is(err, ErrRankTooLow) {
		t.Fatalf("rank: %v", err)
	}
}
