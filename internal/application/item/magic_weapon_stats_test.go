package item

import (
	"testing"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
)

func TestMainMagicWeaponGrowsByItsLevel(t *testing.T) {
	bonuses := character.NewEquipmentStatBonuses()
	eq := &domainitem.Item{StarLevel: 10, Properties: map[string]interface{}{"mainPropNum1": 1000.0, "mainPropNum2": 40.0}}
	aggregateMagicWeaponStats(eq, &models.EquiptTemplateTemplate{Kind: 8, Type: 800, MainProp1: 1, MainProp2: 11}, &bonuses)
	if bonuses.Flat[character.PropMaxHP] != 40700 || bonuses.Flat[character.PropSpeed] != 904 {
		t.Fatalf("unexpected stats: %v", bonuses.Flat)
	}
}

func TestRefinedLinesCountWithStars(t *testing.T) {
	bonuses := character.NewEquipmentStatBonuses()
	eq := &domainitem.Item{StarLevel: 1, Properties: map[string]interface{}{
		"flag": `{"succ0":{"propType":1,"propVal":12000},"succ1":{"propType":27,"propVal":2.5}}`,
	}}
	aggregateMagicWeaponStats(eq, &models.EquiptTemplateTemplate{Kind: 8, Type: 801}, &bonuses)
	if bonuses.Flat[character.PropMaxHP] != 12480 || bonuses.Float[character.PropResiCritical] != 2.6 {
		t.Fatalf("unexpected stats: %v %v", bonuses.Flat, bonuses.Float)
	}
}
