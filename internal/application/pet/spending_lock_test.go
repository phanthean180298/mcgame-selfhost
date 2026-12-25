// A free pet stays free only while everything spent on it is free: books, wash potions, and the gold of a skill place.
package pet

import (
	"context"
	"testing"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"

	"go.uber.org/zap"
)

func lockTestService(t *testing.T, bound bool, char *character.Character, items ...*domainitem.Item) (*Service, *openSkillPetRepo, *bookSkillItemRepo) {
	t.Helper()
	p := &domainpet.Pet{ID: 7, CharacterID: 1, TemplateID: 1001, Level: 1, GrowRate: 1,
		CreatureData: map[string]interface{}{"classId": 3, "classIds": 3, "qLevel": 3}, Property: map[string]interface{}{"skill6": -1}}
	p.SetBinded(bound)
	pets := &openSkillPetRepo{pets: map[int64]*domainpet.Pet{7: p}}
	bag := &bookSkillItemRepo{items: map[int64]*domainitem.Item{}}
	for _, it := range items {
		it.CharacterID, it.SlotType = 1, domainitem.SlotTypeBag
		bag.items[it.ID] = it
	}
	service := NewService(pets, zap.NewNop())
	service.SetItemRepository(bag)
	service.SetCharacterRepository(&openSkillCharacterRepo{characters: map[int64]*character.Character{1: char}})
	service.SetGameDataManager(newPetSkillBookGameData(t))
	return service, pets, bag
}

func TestDeletePetSkill_LocksOnlyWithALockedPotion(t *testing.T) {
	for _, tc := range []struct {
		name              string
		petBound          bool
		locked, free      int
		wantBound         bool
		wantLocked, wantF int
	}{
		{"free pet, free potion", false, 0, 2, false, 0, 1},
		{"free pet, locked potion", false, 2, 0, true, 1, 0},
		{"free pet takes the free one first", false, 2, 2, false, 2, 1},
		{"locked pet takes the locked one first", true, 2, 2, true, 1, 2},
	} {
		t.Run(tc.name, func(t *testing.T) {
			items := []*domainitem.Item{}
			if tc.locked > 0 {
				items = append(items, &domainitem.Item{ID: 1, TemplateID: petSkillDeleteItemTemplateID, StackCount: tc.locked, IsBound: true})
			}
			if tc.free > 0 {
				items = append(items, &domainitem.Item{ID: 2, TemplateID: petSkillDeleteItemTemplateID, StackCount: tc.free})
			}
			service, pets, bag := lockTestService(t, tc.petBound, &character.Character{ID: 1}, items...)
			pets.pets[7].Property["skill1"] = 5527

			result, err := service.DeletePetSkill(context.Background(), 1, 7, 1)
			if err != nil {
				t.Fatal(err)
			}
			left := func(id int64) int {
				if it := bag.items[id]; it != nil {
					return it.StackCount
				}
				return 0
			}
			if got := pets.pets[7].IsBound(); got != tc.wantBound || result.LockedNow != (got && !tc.petBound) {
				t.Fatalf("bound %v want %v, locked now %v", got, tc.wantBound, result.LockedNow)
			}
			if left(1) != tc.wantLocked || left(2) != tc.wantF {
				t.Fatalf("potions left: locked %d want %d, free %d want %d", left(1), tc.wantLocked, left(2), tc.wantF)
			}
		})
	}
}

func TestOpenPetSkill_KimPhieuLocksGoldDoesNot(t *testing.T) {
	for _, tc := range []struct {
		name           string
		selected       int
		gold, goldBind int64
		wantErr        bool
		wantBound      bool
		wantType       string
	}{
		{"pays with Kim Phiếu", 3, 1000, 1000, false, true, currencyGoldBind},
		{"no Kim Phiếu left, pays with gold", 3, 1000, 0, false, false, currencyGold},
		{"chose gold", selectedGold, 1000, 1000, false, false, currencyGold},
		{"chose gold and has none", selectedGold, 0, 1000, true, false, ""},
	} {
		t.Run(tc.name, func(t *testing.T) {
			service, pets, _ := lockTestService(t, false, &character.Character{ID: 1, Gold: tc.gold, GoldBind: tc.goldBind, SelectedGoldType: tc.selected})
			result, err := service.OpenPetSkill(context.Background(), 1, 7, 6)
			if (err != nil) != tc.wantErr {
				t.Fatalf("error %v, want one: %v", err, tc.wantErr)
			}
			if got := pets.pets[7].IsBound(); got != tc.wantBound {
				t.Fatalf("bound %v, want %v", got, tc.wantBound)
			}
			if err == nil && (result.CurrencyType != tc.wantType || result.LockedNow != tc.wantBound) {
				t.Fatalf("paid with %s, locked now %v", result.CurrencyType, result.LockedNow)
			}
		})
	}
}

func TestLearnSkillFromBook_LockedBookLocksTheFreePet(t *testing.T) {
	for _, locked := range []bool{true, false} {
		service, pets, _ := lockTestService(t, false, &character.Character{ID: 1}, &domainitem.Item{ID: 9001, TemplateID: 3216, StackCount: 1, IsBound: locked})
		result, err := service.LearnSkillFromBook(context.Background(), 1, 7, 9001)
		if err != nil {
			t.Fatal(err)
		}
		if pets.pets[7].IsBound() != locked || result.LockedNow != locked {
			t.Fatalf("locked book %v: bound %v, locked now %v", locked, pets.pets[7].IsBound(), result.LockedNow)
		}
	}
}

func TestContractLockedPets_SavesTheLock(t *testing.T) {
	service, pets, _ := lockTestService(t, false, &character.Character{ID: 1, PetMaxNum: 10})
	for _, locked := range []bool{true, false} {
		contract := service.ContractPets
		if locked {
			contract = service.ContractLockedPets
		}
		delete(pets.pets, 0)
		got, err := contract(context.Background(), 1, []int{1001})
		if err != nil {
			t.Fatal(err)
		}
		if stored := pets.pets[got[0].ID]; stored == nil || stored.IsBound() != locked {
			t.Fatalf("locked %v: stored %+v", locked, stored)
		}
	}
}
