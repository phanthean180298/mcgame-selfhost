// Gems in gear: their own property, and 1% max HP for each level 5 gem.
package item

import (
	"encoding/json"
	"testing"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

func TestLevelFiveGemsGiveMaxHP(t *testing.T) {
	rows := make([]json.RawMessage, 0, 2)
	for _, tpl := range []models.ItemTemplateTemplate{
		{ID: 57, Type: 503, PropType: 1, ProplNum: 7, ItemLevel: 4},
		{ID: 62, Type: 503, PropType: 1, ProplNum: 10, ItemLevel: 5},
	} {
		row, err := json.Marshal(tpl)
		if err != nil {
			t.Fatal(err)
		}
		rows = append(rows, row)
	}
	data := gamedata.NewManager(nil, zap.NewNop())
	if err := data.GetCache().LoadTable(models.TableItemTemplate, rows); err != nil {
		t.Fatal(err)
	}
	s := NewService(nil, zap.NewNop())
	s.SetGameDataManager(data)

	bonuses := character.NewEquipmentStatBonuses()
	gear := &domainitem.Item{Properties: map[string]interface{}{"t1": 57, "t2": 62, "t3": 62, "t4": 0}}
	s.aggregateGemStats(gear, &bonuses)
	if bonuses.Percent[character.PropMaxHP] != 2 || bonuses.Flat[character.PropStrength] != 27 {
		t.Fatalf("max HP %v%%, strength %v", bonuses.Percent[character.PropMaxHP], bonuses.Flat[character.PropStrength])
	}
}

func TestResistancesOfGemsCountLessAndLess(t *testing.T) {
	for gems, want := range map[float64]float64{0: 0, 35: 35, 40: 40, 60: 44, 90: 47, 135: 50, 300: 56} {
		if got := character.GemResistWorth(gems); got != want {
			t.Errorf("%v points are worth %v, want %v", gems, got, want)
		}
	}
	gems := character.NewEquipmentStatBonuses()
	for range 4 {
		gems.AddGem(7, 35)
	}
	gems.AddGem(8, 35)
	gems.AddGem(1, 100)
	gems.WeakenGemResists()
	if got := gems.Float[character.PropResiDizzy]; got <= 50 || got >= 51 {
		t.Errorf("140 points of one state are worth %v", got)
	}
	if gems.Float[character.PropResiConfusion] != 35 || gems.Flat[character.PropStrength] != 100 {
		t.Errorf("other gems changed: %+v", gems)
	}
}
