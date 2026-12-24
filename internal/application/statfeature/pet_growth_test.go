// Contract levels, handbook filling, the evolution it opens and the bonuses both give.
package statfeature

import (
	"context"
	"errors"
	"testing"

	domainpet "mcgame-server/internal/domain/pet"
	domainfeature "mcgame-server/internal/domain/statfeature"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

type savingRepository struct{ testRepository }

func (r *savingRepository) UpsertCharacterFeatureState(_ context.Context, state *domainfeature.CharacterFeatureState) error {
	kept := []*domainfeature.CharacterFeatureState{state}
	for _, old := range r.characterState {
		if old.FeatureKey != state.FeatureKey {
			kept = append(kept, old)
		}
	}
	r.characterState = kept
	return nil
}

func growthService(t *testing.T) *Service {
	t.Helper()
	service := NewService(&savingRepository{}, zap.NewNop())
	service.SetGameDataManager(loadTestManager(t, map[string][]map[string]interface{}{
		models.TablePetContract: {
			{"id": 1, "req_exp": 20, "req_num": 1, "prop1": 1, "prop_num1": 5.0, "extra_num1": 2.0},
			{"id": 2, "req_exp": 30, "req_num": 2, "prop1": 1, "prop_num1": 9.0},
		},
		models.TableCreatureHandbook: {
			{"id": 1, "relate_id": 19, "evolution_id": 1407, "class_id": 1, "active_num1": 1500, "prop_type": 4, "prop_num": 10},
			{"id": 2, "relate_id": 20, "class_id": 2, "active_num1": 1500, "prop_type": 5, "prop_num": 10},
		},
	}))
	return service
}

func TestContractRaisesLevelAndIsKept(t *testing.T) {
	ctx, service := context.Background(), growthService(t)
	step, err := service.Contract(ctx, 7, 1)
	if err != nil || step.Stones != 1 {
		t.Fatalf("first step %+v %v", step, err)
	}
	if step, err = service.RaiseContract(step); err != nil {
		t.Fatal(err)
	}
	if step.Level != 1 || step.Exp != 0 || step.Stones != 2 {
		t.Fatalf("after one try %+v", step)
	}
	if err := service.SaveContract(ctx, 7, step); err != nil {
		t.Fatal(err)
	}
	if kept, _ := service.Contract(ctx, 7, 1); kept.Level != 1 {
		t.Fatalf("kept %+v", kept)
	}
	if _, err := service.Contract(ctx, 7, 5); !errors.Is(err, ErrGrowthUnknown) {
		t.Fatalf("unknown contract: %v", err)
	}
	state, _ := service.growthState(ctx, 7, domainfeature.FeatureContractPet)
	for class, want := range map[int]int{1: 5, 5: 7} {
		bonuses := domainpet.NewSkillStatBonuses()
		service.applyContractBonus(&bonuses, class, state)
		if got := bonuses.Scaled[1]; int(got) != want {
			t.Fatalf("class %d percent %v, want %d", class, got, want)
		}
	}
	if own := service.AggregateCharacterStatBonuses(ctx, 7); len(own.Percent) != 0 {
		t.Fatalf("the contract reached the character: %v", own.Percent)
	}
}

func TestHandbookSeriesGivesDebuffProps(t *testing.T) {
	bonuses := domainpet.NewSkillStatBonuses()
	applyPetSkillBonus(&bonuses, 32, 2)
	applyPetSkillBonus(&bonuses, 58, 1)
	if bonuses.Named["finalDebuffSuccRate"] != 2 || bonuses.Named["finalResiDebuff"] != 1 {
		t.Fatalf("debuff props lost: %v", bonuses.Named)
	}
}

func TestHandbookOpensEvolution(t *testing.T) {
	ctx, service := context.Background(), growthService(t)
	if service.EvolutionOf(ctx, 7, 19) != 0 {
		t.Fatal("evolution before activation")
	}
	progress, err := service.FillHandbook(ctx, 7, 1, 600)
	if err != nil || progress["actived"] != false {
		t.Fatalf("partly filled %v %v", progress, err)
	}
	if left, _ := service.HandbookLeft(ctx, 7, 1); left != 900 || HandbookGold(left) != 180 {
		t.Fatalf("left %d", left)
	}
	if progress, _ = service.FillHandbook(ctx, 7, 1, 5000); progress["activedNum"] != 1500 || progress["actived"] != true {
		t.Fatalf("filled %v", progress)
	}
	if _, err := service.HandbookLeft(ctx, 7, 1); !errors.Is(err, ErrGrowthDone) {
		t.Fatalf("filled twice: %v", err)
	}
	if got := service.EvolutionOf(ctx, 7, 19); got != 1407 {
		t.Fatalf("evolution %d", got)
	}
	if got := service.HandbookBonuses(ctx, 7).Direct[4]; got != 10 {
		t.Fatalf("handbook bonus %v", got)
	}
}
