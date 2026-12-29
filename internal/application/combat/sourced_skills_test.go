package combat

import (
	"testing"

	domaincombat "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/domain/stats"
	"mcgame-server/internal/gamedata/models"
)

func sourcedSkill(code string, kind, level int) *models.SkillTemplate {
	return &models.SkillTemplate{ID: 9000, CodeName: code, Type: float64(kind), Level: float64(level), TargetType: 4, TargetNum: 1, BuffRate: 100, BuffRound: 4}
}

func TestSourcedHitsAndHeals(t *testing.T) {
	cases := []struct {
		code       string
		kind       int
		level      int
		rate, heal float64
		flat       int
	}{
		{energyBlastCode, gamedataTypeMagicBullet, 1, 0.4, 0, 0},
		{energyBlastBlueCode, gamedataTypeMagicBullet, 2, 0.7, 0, 0},
		{energyBlastViolet, gamedataTypeMagicBullet, 3, 0.9, 0, 0},
		{demonStrikeCode, gamedataTypeMagic, 3, 1.76, 0, 0},
		{sweetWordsCode, gamedataTypeMagic, 2, 0, 0, 520},
		{angryThunderCode, gamedataTypeMagic, 3, 0, 0, 4500},
		{cupidLightCode, gamedataTypeMagicHeal, 1, 0, 66, 0},
		{"SKILL_UNKNOWN", gamedataTypeMagic, 1, 1, 0, 0},
	}
	for _, tc := range cases {
		rule := buildSkillRule(sourcedSkill(tc.code, tc.kind, tc.level))
		if rule.MaxRate != tc.rate || rule.HealPower != tc.heal || rule.Flat != tc.flat {
			t.Errorf("%s level %d: rate %v heal %v flat %d", tc.code, tc.level, rule.MaxRate, rule.HealPower, rule.Flat)
		}
	}
}

func TestSourcedShelterMendsByMagicAttack(t *testing.T) {
	plain := &models.BuffTemplate{ID: 942, Kind: buffRecover, Description: "Tăng 2000 điểm phòng thủ vật lý, mỗi \nlượt hồi phục 1 lượng HP nhất \nđịnh."}
	raised := &models.BuffTemplate{ID: 1735, Kind: buffRecover, Description: "Tăng cao phòng ngự vật lý và hồi \nphục 1 lượng HP nhất định trong \nmỗi lượt đánh"}
	cases := []struct {
		code          string
		buff          *models.BuffTemplate
		regen, defend float64
	}{
		{shelterOneCode, plain, 45, 2000},
		{shelterAllCode, plain, 25, 2000},
		{shelterAllBlueCode, raised, 25, raisedShelterDefence},
	}
	for _, tc := range cases {
		rule := buildBuffRule(tc.buff, sourcedSkill(tc.code, gamedataTypeStateAdd, 2))
		if rule == nil || len(rule.Effects) != 1 || len(rule.Props) != 1 {
			t.Fatalf("%s: %+v", tc.code, rule)
		}
		if rule.Effects[0].Effect != domaincombat.EffectRegenPower || rule.Effects[0].Percent != tc.regen {
			t.Errorf("%s regen: %+v", tc.code, rule.Effects[0])
		}
		if rule.Props[0] != (domaincombat.BuffProp{Prop: stats.PropPhysDef, Size: tc.defend, Flat: true}) {
			t.Errorf("%s defence: %+v", tc.code, rule.Props[0])
		}
	}
}

func TestFaithKeepsRaisedFormsEmpty(t *testing.T) {
	buff := &models.BuffTemplate{ID: 1368, Kind: buffStats, Description: "Tăng cao tối đa tốc độ, bạo kích và miễn giảm vật lý ma pháp cho mục tiêu."}
	rule := buildBuffRule(buff, sourcedSkill(keepFaithCode, gamedataTypeStateAdd, 3))
	if rule == nil || !rule.Good || !rule.ByQuality || len(rule.Props) != 4 || rule.Props[0].Size != 200 {
		t.Fatalf("faith: %+v", rule)
	}
	if other := buildBuffRule(buff, sourcedSkill("SKILL527301", gamedataTypeStateAdd, 3)); other != nil {
		t.Fatalf("a form without a source got numbers: %+v", other)
	}
}

func TestThirstForBloodOnlyWorksAtTheSourcedLevel(t *testing.T) {
	if got := passiveBuffsOf([]*models.SkillTemplate{sourcedSkill(thirstForBloodCode, 11, 2)}); len(got) != 0 {
		t.Fatalf("level 2: %+v", got)
	}
	got := passiveBuffsOf([]*models.SkillTemplate{sourcedSkill(thirstForBloodCode, 11, 3)})
	if len(got) != 1 || got[0].Effect != domaincombat.EffectLifeSteal || got[0].Percent != 30 {
		t.Fatalf("level 3: %+v", got)
	}
}

func TestSoulSkillsFollowTheReference(t *testing.T) {
	plain := &models.BuffTemplate{ID: 1362, Kind: buffStats}
	weak := buildBuffRule(plain, sourcedSkill(weakenSoulCode, gamedataTypeStateAdd, 3))
	if weak == nil || weak.Good || !weak.ByQuality || len(weak.Props) != 2 || weak.Props[0].Size != -7.5 || weak.Props[1].Prop != stats.PropMagDmgCut {
		t.Fatalf("weaken: %+v", weak)
	}
	fast := buildBuffRule(plain, sourcedSkill(keepSpeedCode, gamedataTypeStateAdd, 1))
	if fast == nil || !fast.Good || !fast.ByQuality || len(fast.Props) != 1 || fast.Props[0] != (domaincombat.BuffProp{Prop: stats.PropDodge, Size: 2.5}) {
		t.Fatalf("speed: %+v", fast)
	}
	lock := &models.BuffTemplate{ID: 2150, Kind: 13, Description: "Tất cả hiệu ứng hồi phục trị liệu đều bị vô hiệu"}
	song := sourcedSkill("SKILL545101", gamedataTypeStateAdd, 3)
	song.BuffID = 2150
	rule := buildBuffRule(lock, song)
	if rule == nil || !rule.Lasting || !rule.NoRising || !rule.NoBoss {
		t.Fatalf("lock: %+v", rule)
	}
}
