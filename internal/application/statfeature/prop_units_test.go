// The client shows rate properties of soul, awakening and explorer medal rows as they are written, so 0.05 is
// 0.05 and not 5. Only the final damage properties of the awakening rows are fractions of one.
package statfeature

import (
	"math"
	"testing"

	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

func unitService(t *testing.T) *Service {
	t.Helper()
	service := NewService(&testRepository{}, zap.NewNop())
	service.SetGameDataManager(loadTestManager(t, map[string][]map[string]interface{}{
		models.TableSoul:      {{"id": 1, "prop1": 31, "prop_num1": 0.05, "prop2": 8, "prop_num2": 0.09, "prop3": 13, "prop_num3": 0.05}},
		models.TableAwakening: {{"id": 1, "prop1": 31, "prop_num1": 0.98, "prop2": 62, "prop_num2": 0.0048}},
		models.TableExplorerMedal: {
			{"id": 1, "prop_type1": 34, "prop_num1": 0.09, "prop_type2": 61, "prop_num2": 0.17},
			{"id": 2, "prop_type1": 34, "prop_num1": 0.108, "prop_type2": 61, "prop_num2": 0.17},
		},
	}))
	return service
}

func TestRatePropsKeepTheUnitTheClientShows(t *testing.T) {
	service := unitService(t)
	cases := []struct {
		name  string
		apply func(*domainchar.EquipmentStatBonuses)
		want  map[int]float64
	}{
		{"soul", func(b *domainchar.EquipmentStatBonuses) { service.applySoulBonus(b, 1) },
			map[int]float64{domainchar.PropResiCritical: 0.05, domainchar.PropHit: 0.09, domainchar.PropCritical: 0.05}},
		{"awakening", func(b *domainchar.EquipmentStatBonuses) { service.applyAwakeningBonus(b, 1) },
			map[int]float64{domainchar.PropResiCritical: 0.98, domainchar.PropFinalPhysBonus: 0.48}},
		{"explorer medal", func(b *domainchar.EquipmentStatBonuses) {
			service.applyExplorerMedalBonus(b, map[string]interface{}{"id": 2})
		}, map[int]float64{domainchar.PropRebornRate: 0.198, domainchar.PropResiDefy: 0.34}},
	}
	for _, tc := range cases {
		bonuses := domainchar.NewEquipmentStatBonuses()
		tc.apply(&bonuses)
		for prop, want := range tc.want {
			if got := bonuses.Float[prop]; math.Abs(got-want) > 1e-9 {
				t.Errorf("%s: prop %d = %v, want %v", tc.name, prop, got, want)
			}
		}
	}
}

func TestSmallRebornRatesReachTheCharacter(t *testing.T) {
	char := &domainchar.Character{}
	char.RecalculateStats()
	bonuses := domainchar.NewEquipmentStatBonuses()
	applyCharacterPropBonus(&bonuses, 34, 0.198)
	char.ApplyEquipmentBonuses(bonuses)
	if char.FinalRebornRate != 0.198 {
		t.Fatalf("reborn rate %v", char.FinalRebornRate)
	}
}

func TestPracticeKeepsItsPercentDecimals(t *testing.T) {
	bonuses := domainchar.NewEquipmentStatBonuses()
	applyPraBuffBonus(&bonuses, map[string]interface{}{"peoAttack": 1})
	if got := bonuses.Percent[domainchar.PropAttack]; got != 0.06 {
		t.Fatalf("level 1 attack %v, want 0.06", got)
	}
}
