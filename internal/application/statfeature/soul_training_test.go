package statfeature

import (
	"context"
	"testing"

	domainfeature "mcgame-server/internal/domain/statfeature"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

func TestSoulTrainingGivesThePetTheRowOfItsLevel(t *testing.T) {
	tables := map[string][]map[string]interface{}{models.TableSoul: {
		{"id": 1, "prop1": 1, "prop_num1": 231, "prop10": 31, "prop_num10": 0.05},
		{"id": 2, "prop1": 1, "prop_num1": 470, "prop3": 4, "prop_num3": 118, "prop7": 8, "prop_num7": 0.19, "prop10": 31, "prop_num10": 0.1},
	}}
	for name, test := range map[string]struct {
		progression     *domainfeature.CharacterProgression
		hp, attack, hit float64
		resist          float64
	}{
		"level 2":        {progression: &domainfeature.CharacterProgression{SoulLevel: 2}, hp: 470, attack: 118, hit: 0.19, resist: 0.1},
		"not trained":    {progression: &domainfeature.CharacterProgression{}},
		"no progression": {},
	} {
		t.Run(name, func(t *testing.T) {
			service := NewService(&testRepository{progression: test.progression}, zap.NewNop())
			service.SetGameDataManager(loadTestManager(t, tables))
			got := service.SoulTrainingBonuses(context.Background(), 7)
			if got.Direct[1] != test.hp || got.Direct[4] != test.attack || got.Direct[8] != test.hit || got.Named["finalResiCritical"] != test.resist {
				t.Fatalf("bonuses = %+v", got)
			}
		})
	}
}
