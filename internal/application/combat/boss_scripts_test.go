// Tests of the skills of scripted bosses and of the texts that only monsters use.
package combat

import (
	"slices"
	"testing"

	"mcgame-server/internal/gamedata/models"
)

func TestKillTextsWithoutANumberKill(t *testing.T) {
	for _, text := range []string{"Trực tiếp giết 3 mục tiêu", "Trảm sát 10 mục tiêu", "Hạ gục ngay lập tức 1 mục tiêu.", "Kỹ năng thích sát của thuộc hạ Quỷ Vương"} {
		if rule := buildSkillRule(&models.SkillTemplate{Type: killSkill, Description: text}); rule == nil || rule.KillChance != fullCut {
			t.Fatalf("%q: %+v, want a sure kill", text, rule)
		}
	}
	for _, text := range []string{"Khiến 5 mục tiêu đối phương mất 60%MP", "Gây 100% sát thương ma pháp cho 5 mục tiêu"} {
		if rule := buildSkillRule(&models.SkillTemplate{Type: killSkill, Description: text}); rule != nil && rule.KillChance > 0 {
			t.Fatalf("%q kills: %+v", text, rule)
		}
	}
}

func TestRadaTexts(t *testing.T) {
	drain := parseSkillText(1, "Tạm thời tăng Chính Xác và XPN,\nliên kích 3 mục tiêu, mỗi lần tạo 800% STVL,  hấp thu 500% HP")
	if drain.MaxRate != 8 || drain.LifeSteal != 500 || drain.TargetMaxHP != 0 {
		t.Fatalf("drain %+v, want a blow of 8 times that heals 500%% of it", drain)
	}
	if eclipse := parseSkillText(3, "Gây STMP cực lớn vào 1 kẻ địch (tối đa 60% HP)"); eclipse.LifeCap != 60 || eclipse.MaxRate != hugeRate {
		t.Fatalf("eclipse %+v, want a blow that always reaches 60%% of the life", eclipse)
	}
	if call := parseSkillText(3, "Gây ra 400% sát thương vật lý vào 1 mục tiêu, nhưng không vượt quá 90% giới hạn HP"); call.LifeCap != 90 || call.MaxRate != 4 {
		t.Fatalf("call %+v, want 4 times and at most 90%% of the life", call)
	}
}

func TestSummonIsLeftOutUnlessItRaisesTheDead(t *testing.T) {
	if !revivesByText("Hồi sinh cho 1 mục tiêu") || revivesByText("Triệu hồi 3 quái nhỏ") {
		t.Fatal("a summon is told from a revival by its text")
	}
}

func TestMehdiAndFernandoHaveTheSkillsSeenInTheFilmedFight(t *testing.T) {
	const doomsday, curse, repent, frenzy = 5876, 5877, 5878, 5880
	for id, want := range map[int][]int{1193: {doomsday, curse, repent}, 2012: {doomsday, curse, repent}, 1194: {frenzy}, 2013: {frenzy}} {
		if got := bossScripts[id]; !slices.Equal(got, want) {
			t.Errorf("creature %d has %v, want %v", id, got, want)
		}
	}
}
