// Open-sourced by BaoLT

// The share of purple recipes in gold draws and trades, and free draws that are always purple.
package dress

import (
	"math"
	"math/rand"
	"testing"

	"mcgame-server/internal/gamedata/models"
)

func TestRecipeColourOdds(t *testing.T) {
	service := &Service{rng: rand.New(rand.NewSource(1))}
	pool := []*models.RecipeTemplate{{ID: 1, Color: recipePurple}, {ID: 2, Color: recipeOrange}, {ID: 3, Color: recipeOrange}}
	for _, purple := range []int{goldPurplePerTenThousand, swapPurplePerTenThousand} {
		seen := 0
		for _, drop := range service.rollMany(pool, 50000, purple) {
			if drop.RecipeID == 1 {
				seen++
			}
		}
		if share := float64(seen) / 5; math.Abs(share-float64(purple)) > 100 {
			t.Fatalf("purple share %.0f, want %d", share, purple)
		}
	}
	for _, recipe := range ofColor(pool, recipePurple) {
		if recipe.Color != recipePurple {
			t.Fatalf("free draw can give colour %v", recipe.Color)
		}
	}
}
