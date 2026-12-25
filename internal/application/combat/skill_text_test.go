package combat

import (
	"testing"

	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/domain/stats"
	"mcgame-server/internal/gamedata/models"
)

func TestParseSkillText(t *testing.T) {
	cases := map[string]struct {
		kind int
		text string
		want combat.SkillRule
	}{
		"rate":            {gamedataTypeMagicBullet, "Khống chế không khí tạo thành 1 long quyển phong, tạo thành 150% sát thương ma pháp công kích cho 3 mục tiêu.", combat.SkillRule{MinRate: 1.5, MaxRate: 1.5}},
		"life and a stun": {gamedataTypeClose, "Gây 45% tổng lượng HP sát thương lên kẻ địch,sau đó bị tê liệt 1 lượt", combat.SkillRule{TargetMaxHP: 45, TargetMaxHPLow: 45, SelfStun: 1}},
		"heal":            {gamedataTypeMagicHeal, "Tăng 35% lượng HP", combat.SkillRule{HealHP: 35}},
		"needs a gap":     {gamedataTypeClose, "Nếu mục tiêu đang phòng ngự hoặc ở trạng thái debuff thì sẽ tạo sát thương vật lý là 381%. Debuff càng nhiều, sát thương càng cao. Nếu mục tiêu không phòng ngự hoặc không có\n debuff thì kỹ năng vô hiệu, khi đánh mục tiêu gần chết sẽ khôi phục 1 lượng HP", combat.SkillRule{MinRate: 3.81, MaxRate: 3.81, NeedsGap: true}},
		"kill":            {gamedataTypeMagic, "Có 80% xác suất tiêu diệt ngay mục tiêu", combat.SkillRule{KillChance: 80}},
	}
	for name, tc := range cases {
		if got := parseSkillText(tc.kind, tc.text); got != tc.want {
			t.Errorf("%s: got %+v, want %+v", name, got, tc.want)
		}
	}
}

func TestBuildBuffRule(t *testing.T) {
	skill := &models.SkillTemplate{ID: 1, BuffRate: 50, BuffRound: 3}

	weaker := buildBuffRule(&models.BuffTemplate{ID: 7, IconCode: 1, Kind: buffStats, PercentFlag: 1, Prop1: 4, PropNum1: 50, Description: "Giảm 50% công kích"}, skill)
	if weaker.Good || len(weaker.Props) != 1 || weaker.Props[0] != (combat.BuffProp{Prop: stats.PropPhysAtk, Size: -50}) || weaker.Rate != 50 || weaker.Rounds != 3 {
		t.Errorf("lowering buff = %+v", weaker)
	}

	poison := buildBuffRule(&models.BuffTemplate{ID: 8, Kind: buffPoison, Description: "Mỗi lượt giảm 10% HP, sát thương tối đa bằng công VL x5"}, skill)
	if poison.DotMaxHP != 10 || poison.DotCap != 5 || poison.Bleed {
		t.Errorf("poison = %+v", poison)
	}

	if rule := buildBuffRule(&models.BuffTemplate{ID: 9, Kind: buffStats, Description: "Tăng chính xác"}, skill); rule != nil {
		t.Errorf("a buff without a size = %+v, want none", rule)
	}
}

func TestPetSkillOnOwnPlayerWorksOnThePet(t *testing.T) {
	skill := &models.SkillTemplate{Type: gamedataTypeStateAdd, TargetType: 2, CreKind: "|1|", Description: "Tăng 67% bạo kích"}
	if got := combatTarget(skill); got != combat.TargetSelf {
		t.Errorf("target = %v, want self", got)
	}
	skill.Description = "Giúp chủ nhân tăng 5% tốc độ"
	if got := combatTarget(skill); got != combat.TargetSelfPlayer {
		t.Errorf("target = %v, want the master", got)
	}
}
