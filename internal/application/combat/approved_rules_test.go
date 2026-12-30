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
	for id, want := range map[int64]float64{3916: 30, 3625: 0} {
		if rule := buildSkillRule(&models.SkillTemplate{ID: id, Type: 1}); rule.CostHP != want {
			t.Errorf("skill %v costs %v, want %v", id, rule.CostHP, want)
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
