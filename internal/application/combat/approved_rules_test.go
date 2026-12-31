package combat

import (
	"testing"

	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/gamedata/models"
)

func TestImmuneStatesTakeTheWholeBlow(t *testing.T) {
	for id, want := range map[float64]int{70019: 2, 70040: 1, 70041: 1} {
		rule := &combat.BuffRule{}
		addSourcedState(rule, &models.SkillTemplate{BuffID: id})
		if len(rule.Effects) != want || len(rule.Props) != 0 || !rule.Good {
			t.Errorf("state %v: %+v", id, rule)
		}
	}
}

func TestTheBombPaysForItsBlow(t *testing.T) {
	for id, want := range map[int64]float64{3916: 30, 3625: 30, 3722: 0} {
		if rule := buildSkillRule(&models.SkillTemplate{ID: id, Type: 1}); rule.CostHP != want || rule.LifeBlow != want {
			t.Errorf("skill %v costs %v, want %v", id, rule.CostHP, want)
		}
	}
}

func TestTheDarkTortoiseHitsWithItsOwnHealth(t *testing.T) {
	for code, share := range map[string]string{"SKILL702040": "15", "SKILL702041": "20", "SKILL702042": "30"} {
		text := "Gây ra 25% lực tấn công và " + share + "% sát thương giới hạn HP vào vào 4 mục tiêu, đồng thời có xác suất 50% gây choáng"
		rule := buildSkillRule(&models.SkillTemplate{CodeName: code, Type: 1, Description: text})
		if want := number(share); rule.OwnLifeBlow != want || rule.TargetMaxHP != 0 || rule.TargetMaxHPLow != 0 || rule.OwnHP != 0 || rule.MaxRate != 0.25 {
			t.Errorf("%s: %+v, want %v of its own HP", code, rule, want)
		}
	}
}

func TestMomoHitsWithItsOwnHealthAndStandsStill(t *testing.T) {
	for share, want := range map[string]float64{"30": 30, "45": 45, "60": 60} {
		text := "Gây " + share + "% tổng lượng HP sát thương lên kẻ địch,sau đó bị tê liệt 1 lượt"
		rule := buildSkillRule(&models.SkillTemplate{CodeName: "SKILL300441", Type: 1, Description: text})
		if rule.OwnLifeBlow != want || rule.TargetMaxHP != 0 || rule.TargetMaxHPLow != 0 || rule.MaxRate != 0 || rule.SelfStun != 1 || rule.SelfStunState != 1 {
			t.Errorf("%s%%: %+v", share, rule)
		}
	}
}

func TestAwakenedHealingLooksAtTheWounds(t *testing.T) {
	for text, want := range map[string]bool{
		"Dùng 200% lực trị liệu cho 1 mục tiêu. Mục tiêu \nmất HP càng nhiều, khả năng hồi phục càng cao": true,
		"hồi phục cho đối phương lượng HP bằng 200% lực trị liệu.":                                        false,
	} {
		rule := buildSkillRule(&models.SkillTemplate{Type: gamedataTypeMagicHeal, Description: text})
		if rule.HealPower != 200 || rule.HealWounds != want {
			t.Errorf("%q: power %v, wounds %v", text, rule.HealPower, rule.HealWounds)
		}
	}
}

func TestTheKindOfAMonsterReachesTheFight(t *testing.T) {
	enemy := &combat.Participant{}
	applyTemplateStats(enemy, CalculateCreatureStats(&models.CreatureTemplate{ID: 1, ClassID: 5}, 10))
	if enemy.Kind != 5 {
		t.Fatalf("kind %d, want 5", enemy.Kind)
	}
}

func TestAwakenedRegenerationUsesTheHealingFormula(t *testing.T) {
	buff := &models.BuffTemplate{ID: 30201, Kind: buffRecover, Description: "Mỗi lượt trị liệu 60% cho mục tiêu. Mục tiêu mất máu càng nhiều thì lượng trị liệu càng cao"}
	rule := buildBuffRule(buff, &models.SkillTemplate{ID: 30401, BuffID: 30201, BuffRound: 3})
	if rule == nil || len(rule.Effects) != 1 || rule.Effects[0].Effect != combat.EffectRegenHealing || rule.Effects[0].Percent != 60 {
		t.Fatalf("%+v", rule)
	}
}
