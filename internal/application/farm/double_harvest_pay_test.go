// The growth potion is paid once, and an unpaid one changes nothing.
package farm

import (
	"context"
	"errors"
	"testing"
	"time"

	"go.uber.org/zap"

	"mcgame-server/internal/domain/farm"
)

func TestDoubleHarvestIsPaidOnce(t *testing.T) {
	now := time.Now()
	repo := &stubRepository{plots: map[int]*farm.Plot{1707: {
		CharacterID: 1, PlotNPCID: 1707, CropNPCID: 1229, HarvestItemTemplateID: 2481,
		HarvestCount: 11, TotalHarvestCount: 11, PlantedAt: now, ReadyAt: now.Add(5 * time.Minute),
	}}}
	service := NewService(repo, nil, nil, zap.NewNop())
	broke, paid := errors.New("no gold"), 0

	if _, _, err := service.DoubleHarvestPlot(context.Background(), 1, 1707, func() error { return broke }); !errors.Is(err, broke) {
		t.Fatalf("got %v", err)
	}
	if got := repo.plots[1707].HarvestCount; got != 11 {
		t.Fatalf("unpaid potion raised the harvest to %d", got)
	}
	for range 2 {
		if _, _, err := service.DoubleHarvestPlot(context.Background(), 1, 1707, func() error { paid++; return nil }); err != nil {
			t.Fatal(err)
		}
	}
	if paid != 1 || repo.plots[1707].HarvestCount != 22 {
		t.Fatalf("paid %d times, harvest %d", paid, repo.plots[1707].HarvestCount)
	}
}
