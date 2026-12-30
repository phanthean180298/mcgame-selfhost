package pet

import (
	"context"
	"testing"

	domainpet "mcgame-server/internal/domain/pet"
)

type soulOnly struct{ FeatureBonusProvider }

func (soulOnly) AggregatePetBonuses(context.Context, int64) (domainpet.EquipmentStatBonuses, domainpet.SkillStatBonuses) {
	return domainpet.NewEquipmentStatBonuses(), domainpet.NewSkillStatBonuses()
}

func nothing() domainpet.SkillStatBonuses { return domainpet.NewSkillStatBonuses() }

func (soulOnly) HandbookBonuses(context.Context, int64) domainpet.SkillStatBonuses { return nothing() }
func (soulOnly) ContractBonuses(context.Context, int64) domainpet.SkillStatBonuses { return nothing() }
func (soulOnly) TalentBonuses(context.Context, int64) domainpet.SkillStatBonuses   { return nothing() }
func (soulOnly) MedalBonuses(context.Context, int64) domainpet.SkillStatBonuses    { return nothing() }
func (soulOnly) PracticeBonuses(context.Context, int64) domainpet.SkillStatBonuses { return nothing() }
func (soulOnly) RealSoulBonuses(context.Context, int64) domainpet.SkillStatBonuses { return nothing() }

func (soulOnly) SoulTrainingBonuses(context.Context, int64) domainpet.SkillStatBonuses {
	bonuses := nothing()
	bonuses.AddFeatureProp(1, 60000)
	return bonuses
}

func TestSoulTrainingCountsForThePetInBattleButNotInFightsBetweenPets(t *testing.T) {
	ctx := context.Background()
	service, _ := guardTestService(t, fullGuard())
	stored := func(state domainpet.PetState) *domainpet.Pet {
		return &domainpet.Pet{ID: 8, CharacterID: 1, TemplateID: 7, GrowRate: 2.6, Level: 50, Property: map[string]interface{}{"state": int(state)}}
	}
	plain := service.ReadyForBattle(ctx, stored(domainpet.PetStateBattle)).MaxHP
	service.SetFeatureBonusProvider(soulOnly{})
	if got := service.ReadyForBattle(ctx, stored(domainpet.PetStateBattle)).MaxHP; got != plain+60000 {
		t.Errorf("in battle %d, want %d", got, plain+60000)
	}
	if got := service.ReadyForBattle(ctx, stored(domainpet.PetStateRest)).MaxHP; got != plain {
		t.Errorf("at rest %d, want %d", got, plain)
	}
	raised := service.ReadyForBattle(ctx, stored(domainpet.PetStateBattle))
	service.petRepo = &petGuardPetRepo{pets: map[int64]*domainpet.Pet{8: raised}}
	fresh, err := service.FreshPet(ctx, 8)
	if err != nil || fresh.MaxHP != plain || fresh.CurrentHP > plain {
		t.Errorf("between pets %d of %d, want %d (%v)", fresh.CurrentHP, fresh.MaxHP, plain, err)
	}
}
