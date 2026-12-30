package mount

import (
	"os"
	"regexp"
	"strconv"
	"testing"

	"mcgame-server/internal/domain/rewardbook"
)

func TestRankRatesAreTheOriginalAndFollowThePage(t *testing.T) {
	t.Cleanup(func() { _ = rankRates.Set(nil) })
	seed, err := os.ReadFile("../../../supabase/seeds/data_tbl_mount.sql")
	if err != nil {
		t.Fatal(err)
	}
	ranks := 0
	row := regexp.MustCompile(`(?m)^\t\(\d+, (\d+), [\d.]+, [\d.]+, \d+, (\d+), \d+, (\d+), .*, 2\)[,;]$`)
	for _, cells := range row.FindAllStringSubmatch(string(seed), -1) {
		luck, _ := strconv.Atoi(cells[1])
		rate, _ := strconv.Atoi(cells[2])
		rank, _ := strconv.Atoi(cells[3])
		if rank >= mountRanks {
			continue
		}
		ranks++
		if gotRate, gotLuck := rankRate(rank); gotRate != rate || gotLuck != luck {
			t.Errorf("rank %d starts with %d and %d, the original has %d and %d", rank, gotRate, gotLuck, rate, luck)
		}
	}
	if ranks != mountRanks {
		t.Fatalf("the seed has %d ranks", ranks)
	}
	rows := make([]rewardbook.Row, mountRanks)
	for i := range rows {
		rows[i] = rewardbook.Row{"rate": 77, "luck": 9}
	}
	if err := rankRates.Set(rows); err != nil {
		t.Fatal(err)
	}
	if rate, luck := rankRate(3); rate != 77 || luck != 9 {
		t.Errorf("after a change %d and %d", rate, luck)
	}
}
