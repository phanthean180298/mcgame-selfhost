package item

import (
	"context"
	"errors"
	"testing"
	"time"

	apptitle "mcgame-server/internal/application/title"
	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

type fakeTitles struct {
	held  bool
	until time.Time
}

func (f *fakeTitles) GrantTitle(_ context.Context, _ int64, id int) (apptitle.GrantResult, error) {
	if f.held {
		return apptitle.GrantResult{TitleID: id, Titles: "19"}, nil
	}
	return apptitle.GrantResult{TitleID: id, Titles: "19,475", Added: true}, nil
}

func (f *fakeTitles) GrantTitleUntil(_ context.Context, _ int64, _ int, until time.Time) error {
	f.until = until
	return nil
}

func statedTpl(id int) *models.ItemTemplateTemplate {
	tpl := &models.ItemTemplateTemplate{}
	tpl.ID = toField(tpl.ID, id)
	return tpl
}

func TestMoneyBooks_LockDecidesTheSilver(t *testing.T) {
	for _, locked := range []bool{false, true} {
		char := &character.Character{ID: 1}
		h := &moneyBookEffectHandler{}
		if _, err := h.Apply(context.Background(), nil, char, &domainitem.Item{IsBound: locked}, statedTpl(2271)); err != nil {
			t.Fatal(err)
		}
		if locked && (char.MoneyBind != 100000 || char.Money != 0) || !locked && (char.Money != 100000 || char.MoneyBind != 0) {
			t.Errorf("locked %v: money %d, bound %d", locked, char.Money, char.MoneyBind)
		}
	}
}

func TestMoneyBooks_SeriesEnds(t *testing.T) {
	for id, want := range map[int]moneyBook{
		5002: {kind: lockedGold, amount: 50, next: 5003},
		5010: {kind: lockedGold, amount: 400},
		5028: {kind: lockedGold, amount: 6000},
		3461: {kind: lockedGold, amount: 100},
	} {
		if got, ok := moneyBookOf(id); !ok || got != want {
			t.Errorf("item %d: %+v, want %+v", id, got, want)
		}
	}
	if _, ok := moneyBookOf(5029); ok {
		t.Error("5029 is not a money bag")
	}
}

func TestTitleItems(t *testing.T) {
	titles := &fakeTitles{}
	h := &titleItemEffectHandler{service: &Service{titleService: titles}}
	use := func(id int) error {
		_, err := h.Apply(context.Background(), nil, &character.Character{ID: 1}, &domainitem.Item{}, statedTpl(id))
		return err
	}
	if err := use(1088); err != nil || !titles.until.IsZero() {
		t.Fatalf("permanent title: %v, until %v", err, titles.until)
	}
	if err := use(6936); err != nil || time.Until(titles.until) > 15*24*time.Hour || time.Until(titles.until) < 13*24*time.Hour {
		t.Fatalf("14 day title: %v, until %v", err, titles.until)
	}
	titles.held = true
	if err := use(1088); !errors.Is(err, noteTitleHeld) {
		t.Fatalf("held title: %v", err)
	}
}

func TestStatedThings_NoItemHasTwoRules(t *testing.T) {
	rules := map[int]int{}
	add := func(id int) { rules[id]++ }
	for _, bags := range []map[int][]statedThing{statedBags, statedGiftBags} {
		for id, things := range bags {
			add(id)
			for _, thing := range things {
				if thing.count <= 0 || (thing.item > 0) == (thing.gear > 0) || thing.item == id {
					t.Errorf("bag %d holds %+v", id, thing)
				}
			}
		}
	}
	for id := range titleItems {
		add(id)
	}
	for id := range statedItemChoices {
		add(id)
	}
	for id := range statedGearChoices {
		if len(statedItemChoices[id]) == 0 {
			add(id)
		}
	}
	for id := range statedWingChoices {
		add(id)
	}
	for id := range statedPetChoices {
		add(id)
	}
	for id := range statedPets {
		add(id)
	}
	for id := range statedPetBags {
		add(id)
	}
	for id := range expChests {
		add(id)
	}
	for id := range moneyBooks {
		add(id)
	}
	for id := range pointItems {
		add(id)
	}
	for first, amounts := range moneyBagSeries {
		for i := range amounts {
			add(first + i)
		}
	}
	for id, n := range rules {
		if n > 1 {
			t.Errorf("item %d has %d rules", id, n)
		}
	}
}

func TestPetBag_GivesThePetAndNothingWithoutKnownOdds(t *testing.T) {
	svc := NewService(newItemServiceTestRepo(), zap.NewNop())
	svc.SetPetService(&fakeGrower{pet: &domainpet.Pet{ID: 1}})
	h := &statedChoiceEffectHandler{service: svc}
	result, err := h.Apply(context.Background(), nil, &character.Character{ID: 1}, &domainitem.Item{IsBound: true}, statedTpl(4190))
	if err != nil || len(result.Pets) != 1 || !result.ConsumeItem || len(result.GrantedItems) != 0 {
		t.Fatalf("result %+v, err %v", result, err)
	}
}

func TestExpChest_GivesItsAmountAndLevels(t *testing.T) {
	char := &character.Character{ID: 1, Level: 1}
	result, err := (&expChestEffectHandler{}).Apply(context.Background(), nil, char, &domainitem.Item{}, statedTpl(5958))
	if err != nil || result.ExpGained != 1000000 || !result.LeveledUp || char.Level <= 1 || !result.ConsumeItem {
		t.Fatalf("result %+v, level %d, err %v", result, char.Level, err)
	}
}

func TestStatedPetBag_GivesEveryPetAndThePill(t *testing.T) {
	svc := NewService(newItemServiceTestRepo(), zap.NewNop())
	pets := &awardEffectTestPetService{}
	svc.SetPetService(pets)
	h := &statedPetBagEffectHandler{service: svc}
	result, err := h.Apply(context.Background(), nil, &character.Character{ID: 1}, &domainitem.Item{IsBound: true}, statedTpl(4599))
	if err != nil {
		t.Fatal(err)
	}
	if len(pets.templateIDs) != 12 || pets.templateIDs[0] != 1672 || pets.awardQuality != 1.5 {
		t.Fatalf("pets %v of %v", pets.templateIDs, pets.awardQuality)
	}
	if len(result.GrantedItems) != 1 || result.GrantedItems[0].TemplateID != 3014 || !result.GrantedItems[0].IsBound {
		t.Fatalf("items %+v", result.GrantedItems)
	}
}

func TestStatedChoices_PetsKeepTheirExactQualityAndWingsTheirColour(t *testing.T) {
	h := &statedChoiceEffectHandler{service: NewService(newItemServiceTestRepo(), zap.NewNop())}
	for _, want := range []struct {
		bag, choices, quality int
		exact                 float64
	}{{6081, 9, 16, 1.63}, {3691, 11, 19, 1.9}, {3847, 7, 25, 2.5}, {4817, 9, 14, 1.4}, {3377, 3, 15, 0}, {3846, 3, 20, 0}} {
		result, err := h.Apply(context.Background(), nil, &character.Character{ID: 1}, &domainitem.Item{}, statedTpl(want.bag))
		if err != nil || result.ConsumeItem || len(result.GiftBox.Choices) != want.choices {
			t.Fatalf("bag %d: %+v, err %v", want.bag, result, err)
		}
		if got := result.GiftBox.Choices[0]; got.Quality != want.quality || got.PetQuality != want.exact {
			t.Errorf("bag %d offers %+v", want.bag, got)
		}
	}
}

func TestQuestItems_ABagWithUnknownContentsStays(t *testing.T) {
	h := &questItemEffectHandler{service: NewService(newItemServiceTestRepo(), zap.NewNop())}
	tpl := statedTpl(6546)
	tpl.Type, tpl.UseType = 550, 1
	tpl.Description = "Mở ngẫu nhiên nhận: Túi Chân Hồn Tự Chọn, pet Kim Ngưu"
	if _, err := h.Apply(context.Background(), nil, &character.Character{ID: 1}, &domainitem.Item{}, tpl); err == nil {
		t.Fatal("a bag without known odds must be refused")
	}
}
