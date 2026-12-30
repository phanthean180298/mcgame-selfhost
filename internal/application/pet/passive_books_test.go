// The books of the common passive skills, elementary and intermediate, with the rows of the original data.
package pet

import (
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"testing"

	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

//go:embed testdata/passive_books.json
var passiveBookRows []byte

const (
	elementaryStep   = 12
	dragonFamily     = 6
	barkCoat         = 1386
	intermediateName = " Trung Cấp"
)

func passiveBookService(t *testing.T, family, quality int, books ...int) (*Service, *domainpet.Pet) {
	t.Helper()
	var rows struct{ Books, Skills, Buffs []json.RawMessage }
	if err := json.Unmarshal(passiveBookRows, &rows); err != nil {
		t.Fatal(err)
	}
	manager := newPetSkillBookGameData(t)
	creature, err := json.Marshal(map[string]int{"id": 77, "class_id": family, "q_level": quality})
	if err != nil {
		t.Fatal(err)
	}
	for table, records := range map[string][]json.RawMessage{
		models.TableItemTemplate: rows.Books, models.TableSkill: rows.Skills, models.TableBuff: rows.Buffs, models.TableCreature: {creature},
	} {
		if err := manager.GetCache().LoadTable(table, records); err != nil {
			t.Fatal(err)
		}
	}
	owned := &domainpet.Pet{ID: 7, CharacterID: 1, TemplateID: 77, Level: 1, GrowRate: 1, Property: map[string]interface{}{}}
	items := make(map[int64]*domainitem.Item, len(books))
	for _, id := range books {
		items[int64(id)] = &domainitem.Item{ID: int64(id), CharacterID: 1, TemplateID: id, StackCount: 5}
	}
	service := NewService(&openSkillPetRepo{pets: map[int64]*domainpet.Pet{7: owned}}, zap.NewNop())
	service.SetItemRepository(&bookSkillItemRepo{items: items})
	service.SetGameDataManager(manager)
	return service, owned
}

func givenBySkill(service *Service, skillID int) (string, int, float64) {
	skill := service.gameDataManager.GetSkill(skillID)
	buff := service.gameDataManager.GetBuff(int(skill.BuffID))
	return skill.Name, int(buff.Prop1), float64(buff.PropNum1)
}

func TestIntermediatePassiveBooksTeachTheirSkillBesideTheElementaryOne(t *testing.T) {
	for book := 1386; book <= 1396; book++ {
		elementary := book - elementaryStep
		family := 1
		service, _ := passiveBookService(t, family, 2, elementary, book)
		low, err := service.LearnSkillFromBook(context.Background(), 1, 7, int64(elementary))
		if err != nil {
			t.Fatalf("book %d: %v", elementary, err)
		}
		mid, err := service.LearnSkillFromBook(context.Background(), 1, 7, int64(book))
		if err != nil {
			t.Fatalf("book %d: %v", book, err)
		}
		lowName, lowProp, _ := givenBySkill(service, low.SkillID)
		midName, midProp, _ := givenBySkill(service, mid.SkillID)
		if midName != lowName+intermediateName || midProp != lowProp || mid.Slot != low.Slot+1 {
			t.Errorf("book %d: %s (%d) beside %s (%d)", book, midName, midProp, lowName, lowProp)
		}
		for step, want := range []float64{7, 10, 14} {
			if _, _, got := givenBySkill(service, mid.SkillID); got != want {
				t.Errorf("%s level %d gives %v, want %v", midName, step+1, got, want)
			}
			if next := nextSkillLevel(service.gameDataManager.GetSkill(mid.SkillID), nil, service.gameDataManager.GetAllSkills()); next != nil {
				mid.SkillID = next.GetID()
			}
		}
		var refused *PetSkillBookError
		if _, err := service.LearnSkillFromBook(context.Background(), 1, 7, int64(book)); !errors.As(err, &refused) || refused.Failure != PetSkillBookFailureLearn {
			t.Errorf("book %d taught twice: %v", book, err)
		}
	}
}

func TestIntermediatePassiveBooksRefuseTheWrongPet(t *testing.T) {
	for name, tc := range map[string]struct{ family, quality, book int }{
		"elementary pet":               {1, 1, barkCoat},
		"dragon and Vỏ Ngoài":          {dragonFamily, 3, 1395},
		"dragon and Long Lân Chi Giáp": {dragonFamily, 3, 1396},
	} {
		service, _ := passiveBookService(t, tc.family, tc.quality, tc.book)
		var refused *PetSkillBookError
		if _, err := service.LearnSkillFromBook(context.Background(), 1, 7, int64(tc.book)); !errors.As(err, &refused) || refused.Failure != PetSkillBookFailureBook || refused.Remaining != 5 {
			t.Errorf("%s: %v", name, err)
		}
	}
}
