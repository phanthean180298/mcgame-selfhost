package pet

import (
	"context"
	"testing"
	"time"

	domainpet "mcgame-server/internal/domain/pet"
)

type fakeFoodBuffs struct{ active []domainpet.FoodBuff }

func (f *fakeFoodBuffs) ListFoodBuffs(context.Context, int64, time.Time) ([]domainpet.FoodBuff, error) {
	return f.active, nil
}

func (f *fakeFoodBuffs) StartFoodBuff(_ context.Context, _ int64, buffID int, _ time.Time, _ time.Duration, _ int) error {
	f.active = append(f.active, domainpet.FoodBuff{BuffID: buffID})
	return nil
}

func (f *fakeFoodBuffs) SpendFoodBattle(context.Context, int64) error { return nil }

func TestFoodRaisesTheStatsOfThePetThatIsOut(t *testing.T) {
	service, _ := guardTestService(t, fullGuard())
	statsWith := func(following bool, buffs ...int) *domainpet.Pet {
		food := &fakeFoodBuffs{}
		for _, id := range buffs {
			food.active = append(food.active, domainpet.FoodBuff{BuffID: id})
		}
		service.SetFoodBuffs(food)
		pet := &domainpet.Pet{ID: 8, CharacterID: 1, TemplateID: 7, GrowRate: 2.6, Level: 50, IsFollowing: following}
		service.enrichPet(context.Background(), pet)
		return pet
	}
	plain := statsWith(true)
	speed := plain.GetCombatStats()["speed"]
	for name, test := range map[string]struct {
		buffs           []int
		following       bool
		speed, hp, hit  int
		crit, confusion float64
	}{
		"45 percent speed":     {buffs: []int{1790}, following: true, speed: (speed*45 + 50) / 100},
		"70 percent less":      {buffs: []int{2376}, following: true, speed: -(speed*70 + 50) / 100},
		"1750 life and hit":    {buffs: []int{1871, 1792}, following: true, hp: 1750, hit: 12},
		"both critical foods":  {buffs: []int{1784, 1794}, following: true, crit: 21},
		"confusion and sleep":  {buffs: []int{1788}, following: true, confusion: 9},
		"a resting pet":        {buffs: []int{1790, 1871}},
		"a buff without stats": {buffs: []int{1785}, following: true},
	} {
		t.Run(name, func(t *testing.T) {
			pet := statsWith(test.following, test.buffs...)
			got, was := pet.GetCombatStats(), plain.GetCombatStats()
			if diff := got["speed"] - was["speed"] - test.speed; diff < -1 || diff > 1 {
				t.Errorf("speed %d, was %d", got["speed"], was["speed"])
			}
			if pet.MaxHP-plain.MaxHP != test.hp || got["hit"]-was["hit"] != test.hit {
				t.Errorf("life %d, was %d; hit %d, was %d", pet.MaxHP, plain.MaxHP, got["hit"], was["hit"])
			}
			if pet.PropertyNumber("finalResiCritical") != test.crit || pet.PropertyNumber("finalResiConfusion") != test.confusion {
				t.Errorf("critical %v, confusion %v", pet.PropertyNumber("finalResiCritical"), pet.PropertyNumber("finalResiConfusion"))
			}
		})
	}
}

func TestFeedActivePetWithoutAPet(t *testing.T) {
	service := NewService(&petGuardPetRepo{pets: map[int64]*domainpet.Pet{}}, nil)
	service.SetFoodBuffs(&fakeFoodBuffs{})
	if pet, err := service.FeedActivePet(context.Background(), 1, 1790, time.Minute, 0, false); pet != nil || err != nil {
		t.Fatalf("pet %v, err %v", pet, err)
	}
	if _, err := service.FeedActivePet(context.Background(), 1, 1785, time.Minute, 0, false); err == nil {
		t.Fatal("a food without stats must be refused")
	}
}
