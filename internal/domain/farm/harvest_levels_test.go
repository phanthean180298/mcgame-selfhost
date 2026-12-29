package farm

import (
	"math/rand/v2"
	"testing"
)

func TestDrawKeepsEveryPiece(t *testing.T) {
	drawn := DefaultLevelWeights.Draw(1_000_000, rand.New(rand.NewPCG(1, 2)).IntN)
	total := 0
	for level, count := range drawn {
		total += count
		want := float64(DefaultLevelWeights[level]) * 100
		if diff := float64(count) - want; diff > want*0.15+30 || -diff > want*0.15+30 {
			t.Errorf("level %d came %d times, want about %.0f", level+1, count, want)
		}
	}
	if total != 1_000_000 {
		t.Fatalf("drew %d pieces", total)
	}
}

func TestDrawPicksTheLevelOfTheRoll(t *testing.T) {
	weights := LevelWeights{1, 0, 2, 0, 0, 1}
	for roll, level := range map[int]int{0: 1, 1: 3, 2: 3, 3: 6} {
		if drawn := weights.Draw(1, func(int) int { return roll }); drawn[level-1] != 1 {
			t.Errorf("roll %d gave %v, want level %d", roll, drawn, level)
		}
	}
}

func TestBadWeightsFallBack(t *testing.T) {
	for _, values := range [][]int{nil, {1, 2, 3}, {0, 0, 0, 0, 0, 0}, {-1, 5, 0, 0, 0, 0}} {
		if _, ok := LevelWeightsFrom(values); ok {
			t.Errorf("%v was accepted", values)
		}
	}
	if drawn := (LevelWeights{}).Draw(10, func(int) int { return 0 }); drawn[0] != 10 {
		t.Errorf("empty weights gave %v", drawn)
	}
}
