// Pet equipment prices follow the client's tables, with the higher price of the exclusive positions.
package item

import (
	"testing"

	"mcgame-server/internal/gamedata/models"
)

func TestPetEquipCosts(t *testing.T) {
	common := &models.EquiptTemplateTemplate{Kind: petEquipKind, Position: 50, ReqLevel: 80}
	single := &models.EquiptTemplateTemplate{Kind: petEquipKind, Position: 56, ReqLevel: 100, ReqClassID: "|71|1409|"}
	shared := &models.EquiptTemplateTemplate{Kind: petEquipKind, Position: 57, ReqLevel: 100, ReqClassID: "71"}

	if cost, ok := PetEquipColorCost(common, 3); !ok || cost != (PetEquipCost{2335, 8, 64000, 20}) {
		t.Errorf("colour: %+v %v", cost, ok)
	}
	if _, ok := PetEquipColorCost(common, 4); ok {
		t.Error("orange has no next colour")
	}
	if cost, _ := PetEquipColorCost(single, 0); cost.Count != 4 {
		t.Errorf("single class: %+v", cost)
	}
	if cost, ok := PetEquipBindCost(shared); !ok || cost.Count != 8 {
		t.Errorf("bind: %+v %v", cost, ok)
	}
	if cost, ok := PetEquipPrefixCost(common, 4); !ok || cost.Count != 4 {
		t.Errorf("prefix: %+v %v", cost, ok)
	}
	if _, ok := PetEquipPrefixCost(common, 2); ok {
		t.Error("only purple and orange take new properties")
	}
}
