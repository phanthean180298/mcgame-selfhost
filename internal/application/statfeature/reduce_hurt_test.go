package statfeature

import (
	"testing"

	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/gamedata/models"
)

func TestDamageCutOfAPassiveReachesTheCharacter(t *testing.T) {
	bonuses := domainchar.NewEquipmentStatBonuses()
	ApplyBuffTemplateBonus(&bonuses, &models.BuffTemplate{Prop1: 15, PropNum1: 10, Prop2: 16, PropNum2: 7, PercentFlag: 1})
	c := &domainchar.Character{Level: 1}

	c.ApplyEquipmentBonuses(bonuses)

	if c.FinalReduceHurt1 != 10 || c.FinalReduceHurt2 != 7 {
		t.Errorf("damage cut = %d and %d, want 10 and 7", c.FinalReduceHurt1, c.FinalReduceHurt2)
	}
}
