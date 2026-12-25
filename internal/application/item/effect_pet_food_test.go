package item

import (
	"context"
	"errors"
	"testing"
	"time"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata/models"
)

type fakeFeeder struct {
	PetContractService
	pet     *domainpet.Pet
	buffID  int
	length  time.Duration
	battles int
}

func (f *fakeFeeder) FeedActivePet(_ context.Context, _ int64, buffID int, length time.Duration, battles int, _ bool) (*domainpet.Pet, error) {
	f.buffID, f.length, f.battles = buffID, length, battles
	return f.pet, nil
}

func TestPetFood(t *testing.T) {
	eat := func(feeder *fakeFeeder, id int) (*ItemEffectResult, error) {
		handler := &foodEffectHandler{service: &Service{petService: feeder}}
		return handler.Apply(context.Background(), nil, &character.Character{ID: 1}, &domainitem.Item{TemplateID: id}, &models.ItemTemplateTemplate{ID: int64(id), Type: 502})
	}
	out := &fakeFeeder{pet: &domainpet.Pet{ID: 7}}
	if result, err := eat(out, 2670); err != nil || !result.ConsumeItem || len(result.UpdatedPets) != 1 || out.buffID != 1790 || out.length != 30*time.Minute || out.battles != 0 {
		t.Fatalf("timed food: %+v, %v, %+v", result, err, out)
	}
	if _, err := eat(out, 5001); err != nil || out.battles != 5 || out.length != 0 {
		t.Fatalf("food for battles: %v, %+v", err, out)
	}
	if _, err := eat(&fakeFeeder{}, 2670); !errors.Is(err, noteNoPetOut) {
		t.Fatalf("without a pet: %v", err)
	}
	if _, err := eat(out, 2663); err == nil {
		t.Fatal("food without a stated length must stay in the bag")
	}
	for id, food := range petFoods {
		if _, ok := domainpet.FoodBuffStats(food.buffID); !ok {
			t.Errorf("food %d has a buff without stats", id)
		}
	}
}
