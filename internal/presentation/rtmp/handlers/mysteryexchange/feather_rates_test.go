package mysteryexchange

import (
	"os"
	"regexp"
	"strconv"
	"testing"
)

func TestFeathersCostAsMuchPerCrystalAsTheWingFragment(t *testing.T) {
	read := func(table string, pattern string) map[string]float64 {
		text, err := os.ReadFile("../../../../../supabase/seeds/" + table + ".sql")
		if err != nil {
			t.Fatal(err)
		}
		found := map[string]float64{}
		for _, row := range regexp.MustCompile(pattern).FindAllStringSubmatch(string(text), -1) {
			value, err := strconv.ParseFloat(row[2], 64)
			if err != nil {
				t.Fatal(err)
			}
			found[row[1]] = value
		}
		return found
	}
	crystals := read("data_tbl_recycling", `(?m)^\t\(\d+, 0, (2843|2906|2907), 1, (\d+)\)`)
	gold := map[string]float64{"2843": 8, "2906": 8, "2907": 2}
	for item, price := range gold {
		if crystals[item] <= 0 || price/crystals[item] != 0.4 {
			t.Errorf("item %s gives %v crystals for %v gold, want 0.4 gold each", item, crystals[item], price)
		}
	}
}
