// The class skills struck beside the target, by the type of the original table (1 is close). Pets and monsters follow
// the same type. A gem form without a type goes the way of the skill it strengthens.
package combat

import (
	"os"
	"regexp"
	"slices"
	"strconv"
	"testing"

	"mcgame-server/internal/gamedata/models"
)

var closeClassSkills = []string{
	"Bài Sơn Đảo Hải", "Hoành Tảo Thiên Quân", "Huyết Mê Cuồng Sát", "Hồng Liên Xung Trảm", "Hậu Phát Chế Nhân", "Khai Sơn Chi Lực",
	"Ngưng Khí Quyết", "Phá Giáp Kích", "Phá Toái", "Thuẫn Kích", "Táng Thần", "Xung Kích", "Ám Hồn",
}

func TestTheCloseSkillsOfEveryClassRunUpToTheTarget(t *testing.T) {
	seed, err := os.ReadFile("../../../supabase/seeds/data_tbl_skill.sql")
	if err != nil {
		t.Fatal(err)
	}
	rows := regexp.MustCompile(`'([^'\n]+)', [^,']+, [^,']+, '\|([1-6])\|', [^,']+, [^,']+, [^,']+, (?:NULL|'[^']*'), ([-\d.]+), [-\d.]+, (\d+), (?:[^,']+, ){6}[^,']+\)[,;]\n`).FindAllStringSubmatch(string(seed), -1)
	found := []string{}
	for _, row := range rows {
		kind, _ := strconv.Atoi(row[4])
		targets, _ := strconv.ParseFloat(row[3], 64)
		info := buildSkillInfoFromGamedata(&models.SkillTemplate{Name: row[1], Type: float64(kind), TargetNum: targets, TargetType: 4}, nil)
		if near := info.Template.Range == 1; near != slices.Contains(closeClassSkills, row[1]) {
			t.Errorf("%s of class %s, type %d, runs up: %v", row[1], row[2], kind, near)
		} else if near && !slices.Contains(found, row[1]) {
			found = append(found, row[1])
		}
	}
	if len(found) != len(closeClassSkills) {
		t.Errorf("the table has %d of the %d close skills: %v", len(found), len(closeClassSkills), found)
	}
}

func TestAGemFormWithoutATypeRunsUpButKeepsItsReach(t *testing.T) {
	info := buildSkillInfoFromGamedata(&models.SkillTemplate{Name: "Bảo Thạch*Xung Kích Chấn Động", CodeName: "SKILL1000723", TargetNum: 1, TargetType: 4}, nil)
	if info.Template.Range != 1 || info.Close {
		t.Errorf("range %d, close %v", info.Template.Range, info.Close)
	}
}
