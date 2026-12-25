// Open-sourced by BaoLT

package mysterytreasure

import (
	"context"
	"errors"
	"testing"
)

func TestScrollIsRefusedAsEveryRecipeIsOpen(t *testing.T) {
	svc, _, _, _ := setupMakeSvc(t)
	if err := svc.LearnRecipeFromItem(context.Background(), 1, recipeScrollFirst); !errors.Is(err, ErrRecipeKnown) {
		t.Fatalf("scroll must be refused, got %v", err)
	}
	if learned := svc.MakeDataWire()["learnedRec"].(map[string]interface{}); learned["1"] != float64(1) {
		t.Fatalf("recipe 1 not open: %v", learned)
	}
}
