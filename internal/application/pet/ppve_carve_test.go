package pet

import (
	"context"
	"errors"
	"testing"

	domainpet "mcgame-server/internal/domain/pet"

	"go.uber.org/zap"
)

func newCarver(t *testing.T, floor, kp int) *PPVEService {
	t.Helper()
	service := NewPPVEService(newPPVEFeatureRepo(), nil, zap.NewNop())
	service.SetGameData(&fakePPVEGameData{})
	if err := service.saveState(context.Background(), 1, &PPVEState{PPVEFloor: floor, KP: kp}); err != nil {
		t.Fatal(err)
	}
	return service
}

func TestCarvingsStayWithinFiveLevelsOfEachOther(t *testing.T) {
	service, ctx := newCarver(t, 20, 1000), context.Background()
	for i := 0; i < 5; i++ {
		if _, err := service.LevelUpCarve(ctx, 1, 0, 0); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := service.LevelUpCarve(ctx, 1, 0, 0); !errors.Is(err, ErrCarveLead) {
		t.Fatalf("sixth level: %v", err)
	}
	if _, err := service.LevelUpCarve(ctx, 1, 0, 2); !errors.Is(err, ErrCarveLocked) {
		t.Fatalf("closed carving: %v", err)
	}
	state, err := service.LevelUpCarve(ctx, 1, 0, 1)
	if err != nil || carveID(carvePart(state, 0), 1) != 1201 || state.KP != 940 {
		t.Fatalf("state = %+v, %v", state, err)
	}
}

func TestCarvingNeedsKPAndStopsAtTheLastLevel(t *testing.T) {
	ctx := context.Background()
	if _, err := newCarver(t, 0, 9).LevelUpCarve(ctx, 1, 0, 0); !errors.Is(err, ErrCarveKP) {
		t.Fatalf("poor: %v", err)
	}
	service := newCarver(t, 0, 1000)
	var state *PPVEState
	for i := 0; i < 20; i++ {
		var err error
		if state, err = service.LevelUpCarve(ctx, 1, 7, 0); err != nil {
			t.Fatal(err)
		}
	}
	if state.MasterLevel != 1 {
		t.Fatalf("master level = %d", state.MasterLevel)
	}
	if _, err := service.LevelUpCarve(ctx, 1, 7, 0); !errors.Is(err, ErrCarveMax) {
		t.Fatalf("past the end: %v", err)
	}
	pet := &domainpet.Pet{MaxHP: 100, Property: map[string]interface{}{"finalAttack": 50.0}}
	boosted, err := service.BoostFighter(ctx, 1, pet)
	if err != nil || boosted.MaxHP != 400 || boosted.GetCombatStats()["attack"] != 70 || pet.MaxHP != 100 {
		t.Fatalf("boosted = %+v, %v", boosted, err)
	}
}
