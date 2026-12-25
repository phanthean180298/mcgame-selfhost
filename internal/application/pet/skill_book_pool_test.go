package pet

import (
	"context"
	"encoding/json"
	"errors"
	"testing"

	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

func familyBookService(t *testing.T, creature int) (*Service, *domainpet.Pet, *domainitem.Item) {
	t.Helper()
	owned := &domainpet.Pet{ID: 7, CharacterID: 1, TemplateID: creature, Level: 1, GrowRate: 1, Property: map[string]interface{}{}}
	book := &domainitem.Item{ID: 90, CharacterID: 1, TemplateID: 802, StackCount: 3}
	manager := newPetSkillBookGameData(t)
	load := func(table string, rows ...string) {
		records := make([]json.RawMessage, 0, len(rows))
		for _, row := range rows {
			records = append(records, json.RawMessage(row))
		}
		if err := manager.GetCache().LoadTable(table, records); err != nil {
			t.Fatal(err)
		}
	}
	load(models.TableItemTemplate, `{"id":802,"req_class":"|3|","propl_num":1,"name":"Yếu Quyết Hệ Thực Vật Sơ Cấp","kind":5,"type":506,"use_type":2,"description":"Có xác suất học được kỹ năng Hệ Thực Vật:  \nẢo Hoa  \nKỳ Hương, Hoành Tảo, Tên Bị C"}`)
	load(models.TableSkill,
		`{"id":11,"name":"Ảo Hoa Kỳ Hương","code_name":"a","level":1,"cre_kind":"3|1"}`,
		`{"id":12,"name":"Ảo Hoa Kỳ Hương","code_name":"a","level":2,"cre_kind":"3|1"}`,
		`{"id":13,"name":"Hoành Tảo","code_name":"b","level":1,"cre_kind":"1|1"}`,
		`{"id":14,"name":"Hoành Tảo Tiễn Vĩ","code_name":"c","level":1,"cre_kind":"3|1"}`,
	)
	service := NewService(&openSkillPetRepo{pets: map[int64]*domainpet.Pet{7: owned}}, zap.NewNop())
	service.SetItemRepository(&bookSkillItemRepo{items: map[int64]*domainitem.Item{90: book}})
	service.SetGameDataManager(manager)
	return service, owned, book
}

func TestFamilyBookTeachesAListedSkillThePetCanLearnOnlyOnce(t *testing.T) {
	service, _, book := familyBookService(t, 1001)

	result, err := service.LearnSkillFromBook(context.Background(), 1, 7, 90)
	if err != nil || result.SkillID != 11 || result.RemainingStack != 2 {
		t.Fatalf("first book: %+v, %v", result, err)
	}

	_, err = service.LearnSkillFromBook(context.Background(), 1, 7, 90)
	var refused *PetSkillBookError
	if !errors.As(err, &refused) || refused.Failure != PetSkillBookFailureLearn || refused.Remaining != 2 {
		t.Fatalf("second book: %v, stack %d", err, book.StackCount)
	}
}

func TestFamilyBookIsKeptWhenThePetIsOfAnotherFamily(t *testing.T) {
	service, _, _ := familyBookService(t, 1002)

	_, err := service.LearnSkillFromBook(context.Background(), 1, 7, 90)
	var refused *PetSkillBookError
	if !errors.As(err, &refused) || refused.Failure != PetSkillBookFailureBook || refused.Remaining != 3 {
		t.Fatalf("got %v", err)
	}
}

func TestNextSkillLevelIsFoundWhenIDsAreNotConsecutive(t *testing.T) {
	first := &models.SkillTemplate{ID: 2838, Name: "Phản Ứng Trì Độn", Level: 1, CreKind: "5|1"}
	other := &models.SkillTemplate{ID: 2839, Name: "Kích Trạng Loạn Tâm", Level: 2, CreKind: "5|1"}
	foreign := &models.SkillTemplate{ID: 2840, Name: first.Name, Level: 2, CreKind: "2|1"}
	second := &models.SkillTemplate{ID: 2843, Name: first.Name, Level: 2, CreKind: "5|1"}
	all := []*models.SkillTemplate{second, foreign, other, first}

	if got := nextSkillLevel(first, other, all); got != second {
		t.Fatalf("next of level 1 = %+v", got)
	}
	if got := nextSkillLevel(second, nil, all); got != nil {
		t.Fatalf("next of the last level = %+v", got)
	}
}

func TestPotentialBookRisesPastTheRowsOfAnotherBook(t *testing.T) {
	first := &models.SkillTemplate{ID: 3750, Name: "Kích Thích Tiềm Năng - Bão Tố", Level: 1, CreKind: "0", CodeName: "SKILL486901"}
	other := &models.SkillTemplate{ID: 3751, Name: "Kích Thích Tiềm Năng - Nhiệt Huyết", Level: 1, CreKind: "0", CodeName: "SKILL487001"}
	second := &models.SkillTemplate{ID: 3752, Name: first.Name, Level: 2, CreKind: "6|1", CodeName: first.CodeName}
	third := &models.SkillTemplate{ID: 3754, Name: first.Name, Level: 3, CreKind: "6|2", CodeName: first.CodeName}
	all := []*models.SkillTemplate{first, other, second, third}

	if got := nextSkillLevel(first, other, all); got != second {
		t.Fatalf("next of level 1 = %+v", got)
	}
	if got := nextSkillLevel(second, nil, all); got != third {
		t.Fatalf("next of level 2 = %+v", got)
	}
}
