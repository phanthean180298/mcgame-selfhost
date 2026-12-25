// A harvest that does not fit in the bag leaves the crop in the field.
package farm

import (
	"context"
	"errors"
	"testing"
	"time"

	"go.uber.org/zap"

	appitem "mcgame-server/internal/application/item"
	"mcgame-server/internal/domain/farm"
	domainitem "mcgame-server/internal/domain/item"
)

type fullBagRepository struct{ stubItemRepository }

func (r *fullBagRepository) Create(context.Context, *domainitem.Item) error {
	return errors.New("bag is full")
}

func TestHarvestThatDoesNotFitLeavesTheCrop(t *testing.T) {
	for name, harvester := range map[string]int64{"owner": 1, "visitor": 2} {
		t.Run(name, func(t *testing.T) {
			ready := time.Now().Add(-time.Minute)
			repo := &stubRepository{plots: map[int]*farm.Plot{1707: {
				CharacterID: 1, PlotNPCID: 1707, CropNPCID: 1229, HarvestItemTemplateID: 2481,
				HarvestCount: 11, TotalHarvestCount: 11, PlantedAt: ready.Add(-5 * time.Minute), ReadyAt: ready,
			}}}
			service := NewService(repo, nil, appitem.NewService(&fullBagRepository{}, zap.NewNop()), zap.NewNop())
			if _, err := service.HarvestPlot(context.Background(), 1, harvester, 1707); err == nil {
				t.Fatal("expected an error")
			}
			plot := repo.plots[1707]
			if plot == nil || plot.HarvestCount != 11 || len(plot.SharedHarvesterIDs) != 0 {
				t.Fatalf("crop after the failed harvest: %+v", plot)
			}
		})
	}
}
