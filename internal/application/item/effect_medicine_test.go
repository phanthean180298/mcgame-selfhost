package item

import (
	"context"
	"errors"
	"testing"
	"time"

	"mcgame-server/internal/application/bloodbag"
	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata/models"
)

type fakeUses struct{ counts map[string]int }

func (f *fakeUses) Add(_ context.Context, _ int64, _ time.Time, kind string, step int) (int, error) {
	f.counts[kind] += step
	return f.counts[kind], nil
}

func (f *fakeUses) List(context.Context, int64, time.Time) (map[string]int, error) {
	return f.counts, nil
}

func (f *fakeUses) Move(context.Context, int64, time.Time, string, int, int) (bool, error) {
	return true, nil
}

type fakeEnergy struct {
	restored bool
	amount   int
	percent  int
}

func (f *fakeEnergy) RestoreActpoint(_ context.Context, _ int64, _, amount, percent int) (int, bool, error) {
	f.amount, f.percent = amount, percent
	return 150, f.restored, nil
}

type fakeBloodBag struct {
	slot int
	err  error
}

func (f *fakeBloodBag) Add(_ context.Context, _ int64, slot int, _ int64) (bloodbag.Reserve, error) {
	f.slot = slot
	var reserve bloodbag.Reserve
	return reserve, f.err
}

type fakeGrower struct {
	pet   *domainpet.Pet
	grown int64
	saved int
}

func (f *fakeGrower) ContractPets(context.Context, int64, []int) ([]*domainpet.Pet, error) {
	return nil, nil
}

func (f *fakeGrower) ContractPetsWithQuality(context.Context, int64, []int, int) ([]*domainpet.Pet, error) {
	return []*domainpet.Pet{f.pet}, nil
}

func (f *fakeGrower) GetPetDetail(context.Context, int64, int64) (*domainpet.Pet, error) {
	return f.pet, nil
}

func (f *fakeGrower) GrowPet(_ context.Context, _ *domainpet.Pet, amount int64) bool {
	f.grown += amount
	return false
}

func (f *fakeGrower) Save(context.Context, *domainpet.Pet) error {
	f.saved++
	return nil
}

func medicineTpl(id, useType int) *models.ItemTemplateTemplate {
	tpl := &models.ItemTemplateTemplate{}
	tpl.ID, tpl.Type, tpl.UseType = toField(tpl.ID, id), toField(tpl.Type, 501), toField(tpl.UseType, useType)
	return tpl
}

func toField[T ~int | ~int32 | ~int64 | ~float64](_ T, v int) T { return T(v) }

func TestMedicine_PetGrowth(t *testing.T) {
	cases := []struct {
		name            string
		id, pet, player int
		target          int64
		want            error
	}{
		{"grows", 961, 10, 10, 1, nil},
		{"no pet picked", 961, 10, 10, 0, notePickPet},
		{"pet five above owner", 961, 15, 10, 1, notePetTooHigh},
		{"pet below the stated level", 1586, 29, 40, 1, notePetTooLow},
		{"pet at the top level", 961, domainpet.MaxPetLevel, domainpet.MaxPetLevel, 1, notePetTooHigh},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			grower := &fakeGrower{pet: &domainpet.Pet{ID: 1, Level: c.pet}}
			h := &medicineEffectHandler{service: &Service{petService: grower}}
			_, err := h.Apply(context.Background(), &UseContext{PetID: c.target}, &character.Character{ID: 1, Level: c.player}, &domainitem.Item{}, medicineTpl(c.id, 2))
			if !errors.Is(err, c.want) {
				t.Fatalf("err = %v, want %v", err, c.want)
			}
			if c.want == nil && (grower.grown != 30000 || grower.saved != 1) {
				t.Fatalf("grown %d, saved %d", grower.grown, grower.saved)
			}
			if c.want != nil && grower.saved != 0 {
				t.Fatal("a refused use saved the pet")
			}
		})
	}
}

func TestMedicine_PetLife(t *testing.T) {
	grower := &fakeGrower{pet: &domainpet.Pet{ID: 1, Life: 10}}
	h := &medicineEffectHandler{service: &Service{petService: grower}}
	use := func() error {
		_, err := h.Apply(context.Background(), &UseContext{PetID: 1}, &character.Character{ID: 1}, &domainitem.Item{}, medicineTpl(petLifeMedicine, 2))
		return err
	}
	if err := use(); err != nil || grower.pet.Life != domainpet.MaxLife {
		t.Fatalf("err %v, life %d", err, grower.pet.Life)
	}
	if err := use(); !errors.Is(err, notePetLifeFull) {
		t.Fatalf("err = %v", err)
	}
}

func TestMedicine_BloodBagSlotFollowsTheTarget(t *testing.T) {
	bag := &fakeBloodBag{}
	s := &Service{}
	s.SetMedicineSources(bag, nil, nil)
	h := &medicineEffectHandler{service: s}
	use := func(id, target int) error {
		_, err := h.Apply(context.Background(), &UseContext{TargetType: target}, &character.Character{ID: 1}, &domainitem.Item{}, medicineTpl(id, 3))
		return err
	}
	for _, c := range []struct{ id, target, slot int }{
		{2038, 1, bloodbag.CharacterHP}, {2037, 1, bloodbag.CharacterMP}, {2038, 2, 3}, {2037, 2, 4},
	} {
		if err := use(c.id, c.target); err != nil || bag.slot != c.slot {
			t.Errorf("item %d on %d: slot %d, err %v", c.id, c.target, bag.slot, err)
		}
	}
	bag.err = bloodbag.ErrInvalidAmount
	if err := use(2038, 1); !errors.Is(err, noteBagFilled) {
		t.Errorf("full bag: %v", err)
	}
}

func TestMedicine_DailyLimitCountsOnlyRealUses(t *testing.T) {
	energy, uses := &fakeEnergy{}, &fakeUses{counts: map[string]int{}}
	s := &Service{}
	s.SetMedicineSources(nil, energy, uses)
	h := &medicineEffectHandler{service: s}
	use := func() error {
		_, err := h.Apply(context.Background(), nil, &character.Character{ID: 1}, &domainitem.Item{}, medicineTpl(energyWaterHalf, 1))
		return err
	}
	if err := use(); !errors.Is(err, noteEnergyFull) || len(uses.counts) != 0 {
		t.Fatalf("full energy: %v, counts %v", err, uses.counts)
	}
	energy.restored = true
	for i := 0; i < dailyWaterUses; i++ {
		if err := use(); err != nil {
			t.Fatal(err)
		}
	}
	if err := use(); !errors.Is(err, noteDailyLimit) {
		t.Fatalf("third use: %v", err)
	}
}

func TestMedicine_VigourAndNoviceReset(t *testing.T) {
	uses := &fakeUses{counts: map[string]int{}}
	s := &Service{}
	s.SetMedicineSources(nil, nil, uses)
	h := &medicineEffectHandler{service: s}
	char := &character.Character{ID: 1, Level: 60, Vigor: 5, MaxVigor: 100}
	if _, err := h.Apply(context.Background(), nil, char, &domainitem.Item{}, medicineTpl(vigourWater, 1)); err != nil || char.Vigor != 100 {
		t.Fatalf("vigour %d, err %v", char.Vigor, err)
	}
	if _, err := h.Apply(context.Background(), nil, char, &domainitem.Item{}, medicineTpl(vigourWater, 1)); !errors.Is(err, noteVigourFull) {
		t.Fatalf("full vigour: %v", err)
	}
	if _, err := h.Apply(context.Background(), nil, char, &domainitem.Item{}, medicineTpl(resetMedicineNovice, 1)); !errors.Is(err, noteNoviceOnly) {
		t.Fatalf("level 60 reset: %v", err)
	}
}
