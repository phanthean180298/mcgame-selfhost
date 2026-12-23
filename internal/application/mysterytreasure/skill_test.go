// Open-sourced by BaoLT

package mysterytreasure

import (
	"context"
	"errors"
	"testing"
)

func TestLearnRecipeFromScrollOnce(t *testing.T) {
	svc, _, _, _ := setupMakeSvc(t)
	ctx := context.Background()
	if err := svc.LearnRecipeFromItem(ctx, 1, 5042); err != nil {
		t.Fatal(err)
	}
	if err := svc.LearnRecipeFromItem(ctx, 1, 5042); !errors.Is(err, ErrRecipeKnown) {
		t.Fatalf("second scroll must be refused, got %v", err)
	}
	st, _ := svc.Load(ctx, 1)
	if st.LearnedRec["1"] != 1 {
		t.Fatalf("recipe 1 not learned: %v", st.LearnedRec)
	}
}

func TestGainSkillCarriesPointsOver(t *testing.T) {
	st := DefaultState()
	st.SkiPt = 95
	st.gainSkill(10)
	if st.SkilLvl != 2 || st.SkiPt != 5 {
		t.Fatalf("got level %d points %d", st.SkilLvl, st.SkiPt)
	}
}
