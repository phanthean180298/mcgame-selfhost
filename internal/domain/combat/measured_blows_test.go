// Plain blows measured on play.mafapthuat.lol on 31 December 2026 (docs/research/2026-12-31_02_CONG_THUC_SAT_THUONG_RESEARCH.md).
// The mean of each row must stay within 4% of the formula, so that nobody changes the weight of the defence unseen. Rows with one
// or two blows are left out.
package combat

import (
	"math"
	"testing"

	"mcgame-server/internal/domain/skill"
)

func TestMeasuredBlowsFollowTheDefenceFormula(t *testing.T) {
	const rolls = 20000
	for _, row := range []struct {
		name                   string
		level, attack, defence int
		blows                  []float64
	}{
		{"Mít Ướt on Tuệ Ming in full gear", 54, 991, 14599, []float64{193, 197, 201, 202, 194, 193, 211, 223, 216, 228, 224}},
		{"Mít Ướt on Tuệ Ming without armour", 54, 991, 7014, []float64{355, 329, 376, 337, 384, 350, 330}},
		{"neko on Tuệ Ming in full gear", 53, 5374, 14599, []float64{2889, 3002, 3002, 2916, 3524, 2928, 2990, 3201, 3303, 3182, 2975, 3189, 3266}},
		{"neko on Tuệ Ming without armour", 53, 5374, 7014, []float64{4318, 4441, 3681, 3932, 4104, 3661}},
		{"Tuệ Ming on neko", 87, 12054, 1870, []float64{11717, 12228, 11582, 11748, 11965}},
		{"Tuệ Ming without weapon on neko", 87, 9710, 1870, []float64{9309, 9009, 9282, 8681}},
		{"Tuệ Ming without weapon on Mít Ướt", 87, 9710, 2077, []float64{8603, 9072, 9734, 9559}},
	} {
		measured := 0.0
		for _, blow := range row.blows {
			measured += blow / float64(len(row.blows))
		}
		attacker := &Participant{EntityType: ParticipantTypeCharacter, Level: row.level, Attack: row.attack}
		defender := &Participant{EntityType: ParticipantTypeCharacter, Level: row.level, Defense: row.defence, MaxHP: 99013, CurrentHP: 99013, IsAlive: true}
		total := 0.0
		for range rolls {
			total += float64(CalculateDamage(attacker, defender, &skill.SkillTemplate{Multiplier: 1}).Damage) / rolls
		}
		if math.Abs(total/measured-1) > 0.04 {
			t.Errorf("%s: %.0f a blow, measured %.0f", row.name, total, measured)
		}
	}
}
