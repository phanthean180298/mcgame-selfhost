package pet

import (
	"context"
	"testing"

	"mcgame-server/internal/domain/character"
	domainpet "mcgame-server/internal/domain/pet"

	"go.uber.org/zap"
)

func TestAutoRiseGuardPriceIsWhatIsPaid(t *testing.T) {
	ctx := context.Background()
	repo := &petGuardCharacterRepo{characters: map[int64]*character.Character{1: {ID: 1, Gold: 1_000_000}}}
	service := NewService(&petGuardPetRepo{}, zap.NewNop())
	service.charRepo = repo
	for steps := 0; ; steps++ {
		view, err := service.AutoRiseGuard(ctx, 1, 0)
		if err != nil {
			t.Fatal(err)
		}
		if view.Done() {
			if steps != petGuardHolyMax-petGuardFirstLevel {
				t.Fatalf("done after %d steps", steps)
			}
			return
		}
		had := repo.characters[1].Gold
		if _, err := service.UpgradePetGuardSid(ctx, 1, 0, PetGuardCostTypeGold); err != nil || had-repo.characters[1].Gold != view.Price {
			t.Fatalf("level %d paid %d, price %d, %v", view.Level, had-repo.characters[1].Gold, view.Price, err)
		}
	}
}

func TestFeatherStepsRiseToTheLastStage(t *testing.T) {
	stage, last := domainpet.FeatherStage{}, -1
	for !stage.Last() {
		done, most := stage.Steps()
		if done <= last || done >= most {
			t.Fatalf("%+v is step %d of %d after %d", stage, done, most, last)
		}
		stage, last = stage.NextCheckpoint(), done
	}
	if done, most := stage.Steps(); done != most {
		t.Fatalf("last stage is step %d of %d", done, most)
	}
}
