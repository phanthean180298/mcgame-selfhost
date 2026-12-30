package item

import (
	"os"
	"regexp"
	"strconv"
	"strings"
	"testing"

	"mcgame-server/internal/domain/rewardbook"
	"mcgame-server/internal/gamedata/models"
)

func edit(t *testing.T, key string, rows ...rewardbook.Row) error {
	t.Helper()
	t.Cleanup(func() { _ = rewardbook.Apply(nil) })
	return rewardbook.Apply(map[string][]rewardbook.Row{key: rows})
}

func TestWorkshopRatesFollowThePageWithoutARestart(t *testing.T) {
	feather := &models.ItemTemplateTemplate{Color: 3, NextJewelTid: 1}
	gear := &models.EquiptTemplateTemplate{ReqLevel: 40}
	petRate := func() int { cost, _ := PetEquipColorCost(gear, 3); return cost.Rate }
	upRate := func() int { rate, _ := FeatherUpgradeRate(feather, 0); return rate }
	senior := func() int { rate, _ := wingSeniorRate(3, 12); return rate }
	if StarRate(9, 5, false) != 30 || StarRate(9, 5, true) != 45 || petRate() != 20 || upRate() != 55 || senior() != 100 || wingRates.Rate(3) != 30 {
		t.Fatal("the starting rates are not those of the game")
	}

	stars := make([]rewardbook.Row, len(starLabels))
	for i := range stars {
		stars[i] = rewardbook.Row{"rate": 7, "lucky": 9}
	}
	if err := edit(t, "rate_star", stars...); err != nil || StarRate(9, 5, false) != 7 || StarRate(9, 5, true) != 9 {
		t.Fatalf("stars: %v", err)
	}
	if err := edit(t, "rate_pet_equip_color", rewardbook.Row{"rate": 80}, rewardbook.Row{"rate": 50}, rewardbook.Row{"rate": 30}, rewardbook.Row{"rate": 44}); err != nil || petRate() != 44 {
		t.Fatalf("pet equipment: %v", err)
	}
	if err := edit(t, "rate_feather", rewardbook.Row{"rate": 100}, rewardbook.Row{"rate": 90}, rewardbook.Row{"rate": 75}, rewardbook.Row{"rate": 11}); err != nil || upRate() != 11 || FeatherLuckLimit(feather) != 18 {
		t.Fatalf("feathers: %v", err)
	}
	if err := edit(t, "rate_feather", rewardbook.Row{"rate": 100}, rewardbook.Row{"rate": 90}, rewardbook.Row{"rate": 75}, rewardbook.Row{"rate": 101}); err == nil || upRate() != 11 {
		t.Fatal("a rate above 100 must leave the rate as it was")
	}
}

func TestRefinePrefixFollowsThePage(t *testing.T) {
	last := func(n int) int { return n - 1 }
	if refinePrefix(last) != 5 || refinePrefix(func(int) int { return 0 }) != 1 {
		t.Fatal("the starting shares are not those of the game")
	}
	if err := edit(t, "rate_refine_prefix", rewardbook.Row{"first": 0, "second": 100, "third": 0, "fourth": 0, "best": 0}); err != nil || refinePrefix(last) != 2 {
		t.Fatalf("shares: %v", err)
	}
	if err := edit(t, "rate_refine_prefix", rewardbook.Row{"first": 0, "second": 0, "third": 0, "fourth": 0, "best": 0}); err == nil || refinePrefix(last) != 2 {
		t.Fatal("shares of nothing must be refused")
	}
}

func seedRates(t *testing.T, table string, rateAt int) map[int]float64 {
	t.Helper()
	seed, err := os.ReadFile("../../../supabase/seeds/" + table + ".sql")
	if err != nil {
		t.Fatal(err)
	}
	rates := map[int]float64{}
	for _, row := range regexp.MustCompile(`(?m)^\t\((\d+), .*\)[,;]$`).FindAllStringSubmatch(string(seed), -1) {
		cells := strings.Split(strings.TrimRight(row[0], "),;"), ", ")
		id, _ := strconv.Atoi(row[1])
		if rates[id], err = strconv.ParseFloat(cells[len(cells)-rateAt], 64); err != nil {
			t.Fatal(err)
		}
	}
	return rates
}

func TestSublimeRatesAreTheOriginal(t *testing.T) {
	for table, book := range map[string]*rewardbook.Book{"data_tbl_sublimation": sublimeRates, "data_tbl_sublimation_pet": sublimePetRates} {
		seed := seedRates(t, table, 1)
		if len(seed) != SublimeMaxLevel {
			t.Fatalf("%s has %d levels", table, len(seed))
		}
		for level, rate := range seed {
			if float64(book.Rate(level-1)) != rate {
				t.Errorf("%s level %d starts with %d, the original has %v", table, level, book.Rate(level-1), rate)
			}
		}
	}
}
