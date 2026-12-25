// Open-sourced by BaoLT

package lotto

import (
	"slices"
	"testing"
)

func TestOnlyPetsOfThisDrawCount(t *testing.T) {
	bag := []any{
		map[string]any{"ti": "12", "q": "25"},
		map[string]any{"ti": "12", "q": "16"}, map[string]any{"ti": "29", "q": "25"}, map[string]any{"ti": "12", "q": "1"},
	}
	if got := wishedPetColors(bag, 3); !slices.Equal(got, []int64{3, 1}) {
		t.Fatalf("colours %v, want blue and white", got)
	}
}
