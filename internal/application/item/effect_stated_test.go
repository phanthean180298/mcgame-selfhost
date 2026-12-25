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
	for id, things := range statedBags {
		add(id)
		for _, thing := range things {
			if thing.count <= 0 || (thing.item > 0) == (thing.gear > 0) || thing.item == id {
				t.Errorf("bag %d holds %+v", id, thing)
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

func TestPetBag_GivesThePetAndSometimesTheExtra(t *testing.T) {
	won := 0
	for range 400 {
		svc := NewService(newItemServiceTestRepo(), zap.NewNop())
		grower := &fakeGrower{pet: &domainpet.Pet{ID: 1}}
		svc.SetPetService(grower)
		h := &statedChoiceEffectHandler{service: svc}
		result, err := h.Apply(context.Background(), nil, &character.Character{ID: 1}, &domainitem.Item{IsBound: true}, statedTpl(4190))
		if err != nil || len(result.Pets) != 1 || !result.ConsumeItem {
			t.Fatalf("result %+v, err %v", result, err)
		}
		if len(result.GrantedItems) > 0 {
			won++
			if got := result.GrantedItems[0]; got.TemplateID != 4191 || !got.IsBound {
				t.Fatalf("extra = %+v", got)
			}
		}
	}
	if won == 0 || won > 100 {
		t.Fatalf("extra came %d times in 400", won)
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
