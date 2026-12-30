// Checks that the text of Hồng Liên Xung Trảm gives its first blow and its growth, and that other texts give no growth.
package combat

import (
	"testing"

	"mcgame-server/internal/gamedata/models"
)

func TestGrowthOfAChainComesFromTheText(t *testing.T) {
	skill := buildSkillInfoFromGamedata(&models.SkillTemplate{
		ID: 6096, Name: "Hồng Liên Xung Trảm", Type: 1, AttackNum: 1, TargetNum: 1, AreaAttack: -1, TargetType: 3,
		Description: "Kỹ năng liên kích tấn công 1 mục tiêu. \nLần đầu gây 0.8 sát thương thường, \nsau đó mỗi lượt sẽ tích lũy thêm 0.4 sát thương",
	}, nil).Template
	if skill.Multiplier != 0.8 || skill.ChainGrowth != 0.4 {
		t.Fatalf("first blow %v, growth %v, want 0.8 and 0.4", skill.Multiplier, skill.ChainGrowth)
	}
	if got := chainGrowthOf("Mỗi lần công kích gây 101% sát thương vật lý."); got != 0 {
		t.Fatalf("growth of a plain text = %v, want 0", got)
	}
}

func TestOnlyTheThreePetSkillsChainLong(t *testing.T) {
	for code, want := range map[string]bool{
		"SKILL536601": true, "SKILL1000711": true, "SKILL483601": true, "SKILL701790": true, "SKILL1000722": true,
		"SKILL701788": false, "SKILL1000746": false,
	} {
		if longChains[code] != want {
			t.Errorf("%s: %v, want %v", code, longChains[code], want)
		}
	}
}
