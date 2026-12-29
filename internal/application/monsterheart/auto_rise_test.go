package monsterheart

import (
	"context"
	"testing"
)

func TestAutoRisePriceIsWhatIsPaid(t *testing.T) {
	ctx := context.Background()
	service, owner := newForge(5000, 99)
	view, err := service.AutoRiseVessel(ctx, 1, 1)
	if err != nil || view.Price != 50 {
		t.Fatalf("vessel: %+v %v", view, err)
	}
	if _, _, err := service.RaiseVessel(ctx, 1, 1); err != nil || owner.char.Gold != 4950 {
		t.Fatalf("vessel took %d %v", 5000-owner.char.Gold, err)
	}
	owner.char.MonsterHeart = 100
	if view, err := service.AutoRiseVessel(ctx, 1, 1); err != nil || view.Price != 0 || view.Level != 2 {
		t.Fatalf("vessel paid with energy: %+v %v", view, err)
	}

	if _, _, err := service.AddHearts(ctx, 1, 2, 5); err != nil {
		t.Fatal(err)
	}
	before, err := service.AutoRiseFusion(ctx, 1, 2, 2)
	if err != nil || before.Price != CrystalGoldPrice || before.Level != 0 || before.Most != 2 {
		t.Fatalf("fusion: %+v %v", before, err)
	}
	if _, _, made, err := service.Fuse(ctx, 1, FuseOrder{HeartID: 2, Count: 2, UseCrystal: true, UseGold: true}); err != nil || made != 0 || owner.char.Gold != 4150 {
		t.Fatalf("lost fusion: made %d gold %d %v", made, owner.char.Gold, err)
	}
	after, err := service.AutoRiseFusion(ctx, 1, 2, 2)
	if err != nil || after.Mark == before.Mark || after.Most != 2 {
		t.Fatalf("a lost fusion keeps its hearts and leaves a mark: %+v %v", after, err)
	}
}
