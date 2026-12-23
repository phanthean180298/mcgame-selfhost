package magicweapon

import (
	"testing"

	domainmw "mcgame-server/internal/domain/magicweapon"
)

func threeLines() *domainmw.SubFlag {
	return &domainmw.SubFlag{
		Succ0: &domainmw.SuccinctSlot{PropType: 1, PropVal: 12000},
		Succ1: &domainmw.SuccinctSlot{PropType: 8, PropVal: 2.5},
	}
}

func TestRefineStonesCountOpenedAndLockedLines(t *testing.T) {
	for _, tc := range []struct {
		locks [3]bool
		want  int
	}{
		{[3]bool{false, false, true}, 2},
		{[3]bool{true, false, true}, 3},
		{[3]bool{true, true, true}, 0},
	} {
		if got := refineStones(threeLines(), tc.locks); got != tc.want {
			t.Errorf("locks %v cost %d stones, want %d", tc.locks, got, tc.want)
		}
	}
}

func TestLockedLinesStayAndClosedLinesStayClosed(t *testing.T) {
	rolled := rollLines(threeLines(), [3]bool{true, false, true})
	if *rolled.Succ0 != *threeLines().Succ0 || rolled.Succ1 == nil || rolled.Succ2 != nil {
		t.Fatalf("unexpected roll: %+v", rolled)
	}
}

func TestLineValuesStayInTheirColor(t *testing.T) {
	for propType, r := range activateMWPro {
		tops := []float64{r.ValMin, r.Top0, r.Top1, r.Top2, r.Top3}
		for color, percent := range []int{0, 50, 80, 98} {
			for _, part := range []float64{0, 0.5, 0.999} {
				got := rollLineValue(r, percent, part)
				if got < tops[color] || got > tops[color+1] || (color > 0 && got == tops[color]) {
					t.Errorf("prop %d color %d rolled %v outside %v-%v", propType, color, got, tops[color], tops[color+1])
				}
			}
		}
	}
}

func TestStarsCountFullLines(t *testing.T) {
	if got := fullLines(threeLines()); got != 1 {
		t.Fatalf("stars = %d, want 1", got)
	}
}
