package item

import (
	"encoding/json"
	"testing"

	"mcgame-server/internal/domain/item"
	domainmw "mcgame-server/internal/domain/magicweapon"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

func TestSubWeaponDrawsOneSkillOfItsPoolAndKeepsIt(t *testing.T) {
	data := gamedata.NewManager(nil, zap.NewNop())
	var rows []json.RawMessage
	for i, plan := range []models.PlanTemplate{{St: "7-13", T: 7, Ii: 4897}, {St: "7-13", T: 7, Ii: 4898}, {St: "7-16", T: 7, Ii: 4907}} {
		plan.ID = int64(i + 1)
		row, err := json.Marshal(plan)
		if err != nil {
			t.Fatal(err)
		}
		rows = append(rows, row)
	}
	if err := data.GetCache().LoadTable(models.TablePlan, rows); err != nil {
		t.Fatal(err)
	}
	s := NewService(nil, zap.NewNop())
	s.SetGameDataManager(data)
	sub := &models.EquiptTemplateTemplate{ID: 1431, Kind: domainmw.ItemKind, Type: domainmw.ItemTypeSub, ArtifactSkill: "7-13"}
	seen := map[int]bool{}
	for range 200 {
		it := &item.Item{Properties: map[string]interface{}{"t1": 0}}
		if !s.drawSubSkill(it, sub) {
			t.Fatal("nothing drawn")
		}
		skill := domainmw.TSlotValue(it, 1)
		seen[skill] = true
		if s.drawSubSkill(it, sub) || domainmw.TSlotValue(it, 1) != skill {
			t.Fatal("a skill was drawn twice")
		}
	}
	if len(seen) != 2 || !seen[4897] || !seen[4898] {
		t.Fatalf("drawn %v", seen)
	}
	main := &models.EquiptTemplateTemplate{ID: 1348, Kind: domainmw.ItemKind, Type: domainmw.ItemTypeMain, ArtifactSkill: "4879|7-13"}
	if s.drawSubSkill(&item.Item{}, main) {
		t.Fatal("a main weapon has its base skill in the template")
	}
}

func TestWeaponPlacesAreThoseOfWornThings(t *testing.T) {
	for position := 15; position <= 20; position++ {
		it := &item.Item{SlotType: item.SlotTypeEquipped, SlotIndex: position - 1}
		if !domainmw.IsEquipped(it) || domainmw.IsMainEquipped(it) != (position == 15) || domainmw.IsSubEquipped(it) != (position > 15) {
			t.Fatalf("position %d", position)
		}
	}
}
