// Open-sourced by BaoLT

package statfeature

import (
	"testing"

	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

func fairyFixture(state, satiety int) map[string]interface{} {
	return map[string]interface{}{"fairy": map[string]interface{}{"1": map[string]interface{}{
		"state": state, "doh": satiety, "exp": 14250, "gexp": 87500, "ste": 15, "steG": 15,
		"skillFlag": map[string]interface{}{"s1": 5917},
	}}}
}

func TestOnlyTheGuardingFairyHelps(t *testing.T) {
	service := NewService(&testRepository{}, zap.NewNop())
	service.SetGameDataManager(loadTestManager(t, map[string][]map[string]interface{}{
		models.TableSkill: {{"id": 5917, "type": 11, "buff_id": 2417}},
		models.TableBuff:  {{"id": 2417, "prop1": 4, "prop_num1": 5, "percent_flag": 1}},
	}))
	cases := []struct{ state, satiety, strength, attack int }{
		{1, 7500, 34, 5},
		{1, 0, 0, 5},
		{0, 7500, 0, 0},
	}
	for _, c := range cases {
		bonuses := domainchar.NewEquipmentStatBonuses()
		service.applyFairyBonus(&bonuses, fairyFixture(c.state, c.satiety))
		if got := bonuses.Flat[domainchar.PropStrength]; got != c.strength {
			t.Fatalf("state %d satiety %d strength = %d, want %d", c.state, c.satiety, got, c.strength)
		}
		if got := bonuses.Percent[domainchar.PropAttack]; got != float64(c.attack) {
			t.Fatalf("state %d attack percent = %v, want %d", c.state, got, c.attack)
		}
	}
}
