package awaken

import (
	"os"
	"regexp"
	"strconv"
	"strings"
	"testing"

	"mcgame-server/internal/domain/rewardbook"
)

func edit(t *testing.T, key string, rows ...rewardbook.Row) error {
	t.Helper()
	t.Cleanup(func() { _ = rewardbook.Apply(nil) })
	return rewardbook.Apply(map[string][]rewardbook.Row{key: rows})
}

func TestPityFollowsThePageWithoutARestart(t *testing.T) {
	if AwakenPityStepPercent() != 1 {
		t.Fatal("a miss starts with 1")
	}
	if err := edit(t, "rate_awaken_pity", rewardbook.Row{"rate": 3}); err != nil || AwakenPityStepPercent() != 3 {
		t.Fatalf("pity: %v", err)
	}
}

func secondStepAt(t *testing.T, rate float64) {
	t.Helper()
	rows := make([]rewardbook.Row, len(levelRates.Rows()))
	for i, row := range levelRates.Rows() {
		rows[i] = rewardbook.Row{"rate": row["rate"]}
	}
	rows[1]["rate"] = rate
	if err := edit(t, "rate_awaken", rows...); err != nil {
		t.Fatal(err)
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

func TestBaseRatesAreTheOriginalAndFollowThePage(t *testing.T) {
	seed := seedRates(t, "data_tbl_awakening", 2)
	if len(seed) != AwakenEdge {
		t.Fatalf("the seed has %d steps", len(seed))
	}
	for level, rate := range seed {
		if awakenRate(level) != rate {
			t.Errorf("step %d starts with %v, the original has %v", level, awakenRate(level), rate)
		}
	}
	secondStepAt(t, 33)
	if awakenRate(2) != 33 || awakenRate(1) != 100 || awakenRate(AwakenEdge+1) != 0 {
		t.Error("the changed step is not used")
	}
}
