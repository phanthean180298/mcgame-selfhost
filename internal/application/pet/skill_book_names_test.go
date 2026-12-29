package pet

import (
	"encoding/json"
	"slices"
	"testing"

	"mcgame-server/internal/gamedata/models"
)

func TestBooksFindTheirSkillUnderAnotherName(t *testing.T) {
	service, _, _ := familyBookService(t, 1001)
	rows := []json.RawMessage{
		json.RawMessage(`{"id":6479,"name":"Thánh Thú Bảo Hộ - Nộ","code_name":"a","level":1,"cre_kind":"6|1"}`),
		json.RawMessage(`{"id":60903,"name":"Man Lực","code_name":"b","level":1,"cre_kind":"0"}`),
		json.RawMessage(`{"id":4172,"name":"Man Lực","code_name":"c","level":1,"cre_kind":"0"}`),
		json.RawMessage(`{"id":4171,"name":"Man Lực","code_name":"c","level":2,"cre_kind":"0"}`),
	}
	if err := service.gameDataManager.GetCache().LoadTable(models.TableSkill, rows); err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		row   string
		skill int
	}{
		{`{"id":4775,"name":"Thánh Thú Hủy Diệt - Nộ"}`, 6479},
		{`{"id":2242,"name":"Man Lực"}`, 4172},
		{`{"id":2247,"name":"Toàn Năng Hộ Thuẫn"}`, 0},
	} {
		book := &models.ItemTemplateTemplate{}
		if err := json.Unmarshal([]byte(tc.row), book); err != nil {
			t.Fatal(err)
		}
		got := 0
		if skill := service.resolvePetSkillBookSkill(book); skill != nil {
			got = skill.GetID()
		}
		if got != tc.skill {
			t.Errorf("%s: skill %d, want %d", tc.row, got, tc.skill)
		}
	}
}

func TestMisspeltNamesInAListAreRepaired(t *testing.T) {
	got := skillNamesInBook("Hệ Long: Tảo Vĩ, Long Nhã \nLợi Xỉ")
	if !slices.Equal(got, []string{"tảo vĩ", "long nha lợi xỉ"}) {
		t.Errorf("got %v", got)
	}
}
