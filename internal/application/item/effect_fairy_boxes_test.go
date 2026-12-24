// Open-sourced by BaoLT

package item

import "testing"

func TestFairyFruitBoxFollowsItsOdds(t *testing.T) {
	counts := map[int]int{}
	for roll := 1; roll <= oddsTotal; roll++ {
		counts[pickByOdds(fairyItemBoxes[7247], roll).item]++
	}
	if counts[3392] != 20 || counts[3391] != 30 || counts[3390] != 50 {
		t.Fatalf("fruit odds = %v", counts)
	}
}

func TestFairyBoxOddsAddUp(t *testing.T) {
	for id, rows := range fairyItemBoxes {
		total := 0
		for _, row := range rows {
			total += row.odds
		}
		if total != oddsTotal {
			t.Errorf("box %d odds add up to %d", id, total)
		}
	}
}
