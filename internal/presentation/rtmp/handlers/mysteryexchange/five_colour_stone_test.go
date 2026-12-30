package mysteryexchange

import (
	"os"
	"strings"
	"testing"

	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
)

type stoneRates struct{}

func (stoneRates) GetRecyclings() []*models.RecyclingTemplate {
	return []*models.RecyclingTemplate{{ID: 1302, Color: 3, ItemID: 683, Type: 1, Value: 400}}
}

func (stoneRates) GetItem(int) *models.ItemTemplateTemplate {
	return &models.ItemTemplateTemplate{ID: 683, Color: 3}
}

func TestFiveColourStoneMeltsIntoFourHundredCrystals(t *testing.T) {
	seed, err := os.ReadFile("../../../../../supabase/seeds/data_tbl_recycling.sql")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(seed), "\t(1302, 3, 683, 1, 400),\n") {
		t.Error("the seed has no rate of 400 for item 683")
	}
	h := &Handler{}
	h.SetRates(stoneRates{}, nil)
	for _, color := range []int{0, 3} {
		if got := h.worthOf(&domainitem.Item{TemplateID: 683, ColorCode: color}); got != 400 {
			t.Errorf("a stone stored with quality %d is worth %d, want 400", color, got)
		}
	}
}
