package awaken

import (
	"context"
	"errors"
	"testing"
)

func TestAutoRisePriceIsWhatIsPaid(t *testing.T) {
	ctx := context.Background()
	char := testChar()
	items := &fakeItemPort{count: 5, consumeOK: true}
	svc, _ := newGachaService(t, char, items, &fakeProgress{}, fixedRoller{v: 0.99})
	view, err := svc.AutoRise(ctx, 1)
	if err != nil || view.Price != (12-5)*AwakenBuyGoldPerItem {
		t.Fatalf("%+v %v", view, err)
	}
	if _, err := svc.Awaken(ctx, 1, true); err != nil || char.Gold != 100_000-view.Price {
		t.Fatalf("gold %d %v", char.Gold, err)
	}
	next, err := svc.AutoRise(ctx, 1)
	if err != nil || next.Mark == view.Mark || next.Level != view.Level || next.Price != 12*AwakenBuyGoldPerItem {
		t.Fatalf("after a lost try: %+v %v", next, err)
	}
	char.Money = 1
	if _, err := svc.AutoRise(ctx, 1); !errors.Is(err, ErrInsufficientMoney) {
		t.Fatalf("silver: %v", err)
	}
}
