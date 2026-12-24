// The panel's own highest HP, 84036.0938 with orange pets everywhere and every level full, checks the formula.
package pet

import (
	"context"
	"encoding/json"
	"math"
	"testing"

	"mcgame-server/internal/domain/character"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

func guardTestService(t *testing.T, char *character.Character) (*Service, *petGuardCharacterRepo) {
	t.Helper()
	manager := gamedata.NewManager(nil, zap.NewNop())
	for table, row := range map[string]string{
		models.TablePetGuard: `{"id":60,"lev":30,"sid":2,"prop1":1,"prop_val1":426850000,"prop2":62,"prop_val2":600,"prop3":71,"prop_val3":2700}`,
		models.TableCreature: `{"id":7,"class_ids":10,"use_lv":60}`,
	} {
		if err := manager.GetCache().LoadTable(table, []json.RawMessage{json.RawMessage(row)}); err != nil {
			t.Fatal(err)
		}
	}
	pets := map[int64]*domainpet.Pet{}
	for id := int64(1); id <= 8; id++ {
		pets[id] = &domainpet.Pet{ID: id, CharacterID: 1, TemplateID: 7, GrowRate: 2.6}
	}
	chars := &petGuardCharacterRepo{characters: map[int64]*character.Character{1: char}}
	service := NewService(&petGuardPetRepo{pets: pets}, zap.NewNop())
	service.SetCharacterRepository(chars)
	service.SetGameDataManager(manager)
	return service, chars
}

func fullGuard() *character.Character {
	return &character.Character{ID: 1, PetGuardData: map[string]interface{}{
		"lvData":  map[string]interface{}{"0": 5, "2": 30},
		"petData": map[string]interface{}{"0": 1, "2": 2, "21": 3, "22": 4, "23": 5, "24": 6, "25": 7},
	}}
}

func TestPetGuardStatsMatchThePanel(t *testing.T) {
	service, _ := guardTestService(t, fullGuard())
	for _, tc := range []struct {
		pet          int64
		hp, phyBonus float64
		critDamage   float64
	}{{1, 84036.0938, 11.8125, 53.15625}, {2, 64027.5, 9, 40.5}, {3, 0, 0, 0}, {8, 0, 0, 0}} {
		got := service.petGuardBonuses(context.Background(), &domainpet.Pet{ID: tc.pet, CharacterID: 1})
		if math.Abs(got.Direct[1]-tc.hp) > 0.001 || math.Abs(got.Named["finalEnhPhyHurt"]-tc.phyBonus) > 0.0001 {
			t.Fatalf("pet %d: hp %v bonus %v, want %v %v", tc.pet, got.Direct[1], got.Named["finalEnhPhyHurt"], tc.hp, tc.phyBonus)
		}
		if math.Abs(got.Named["finalCriticalDamage"]-tc.critDamage) > 0.0001 {
			t.Fatalf("pet %d: critical damage %v, want %v percent", tc.pet, got.Named["finalCriticalDamage"], tc.critDamage)
		}
	}
}

func TestPetGuardUpgradePaysTheRightCurrency(t *testing.T) {
	service, chars := guardTestService(t, &character.Character{ID: 1, Gold: 8000, PetGuardOut: 150})
	ctx := context.Background()
	if _, err := service.UpgradePetGuardSid(ctx, 1, 0, PetGuardCostTypeGold); err != nil {
		t.Fatal(err)
	}
	if _, err := service.UpgradePetGuardSid(ctx, 1, 0, PetGuardCostTypeToken); err != nil {
		t.Fatal(err)
	}
	if _, err := service.UpgradePetGuardSid(ctx, 1, 0, PetGuardCostTypeToken); err != pkgerrors.ErrInsufficientFunds {
		t.Fatalf("empty purse: %v", err)
	}
	char := chars.characters[1]
	level := normalizePetGuardState(char.PetGuardData).LvData["0"]
	if char.Gold != 500 || char.PetGuardOut != 0 || level != 3 {
		t.Fatalf("gold %d tokens %d level %d", char.Gold, char.PetGuardOut, level)
	}
}

func TestPetGuardStopsAtTheHighestLevel(t *testing.T) {
	char := fullGuard()
	char.Gold = 1 << 30
	service, _ := guardTestService(t, char)
	for _, sid := range []int{0, 2, 5} {
		if _, err := service.UpgradePetGuardSid(context.Background(), 1, sid, PetGuardCostTypeGold); err != pkgerrors.ErrInvalidInput {
			t.Fatalf("place %d: %v", sid, err)
		}
	}
}

func TestOneWarBeastTakesThreeOfAKind(t *testing.T) {
	char := &character.Character{ID: 1, PetGuardData: map[string]interface{}{
		"petData": map[string]interface{}{"21": 3, "22": 4, "23": 5},
	}}
	service, _ := guardTestService(t, char)
	if _, err := service.MovePetToPetGuardSid(context.Background(), 1, 6, 24); err != pkgerrors.ErrInvalidInput {
		t.Fatalf("fourth of a kind: %v", err)
	}
	if _, err := service.MovePetToPetGuardSid(context.Background(), 1, 6, 31); err != nil {
		t.Fatalf("another war beast: %v", err)
	}
}
