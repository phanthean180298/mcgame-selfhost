// Open-sourced by BaoLT

package statfeature

import (
	"sort"
	"testing"

	domainpet "mcgame-server/internal/domain/pet"
)

func TestActiveFormsSkipExpiredOnes(t *testing.T) {
	forms := activeForms(map[string]interface{}{
		"actArr":      map[string]interface{}{"0": 3.0, "1": 4.0},
		"actLimitObj": map[string]interface{}{"11": 2000.0, "12": 500.0},
	}, 1000)
	sort.Ints(forms)
	if len(forms) != 3 || forms[0] != 3 || forms[1] != 4 || forms[2] != 11 {
		t.Fatalf("forms = %v, want [3 4 11]", forms)
	}
}

func TestAddPetPropsScalesShares(t *testing.T) {
	whole, scaled := domainpet.NewSkillStatBonuses(), domainpet.NewSkillStatBonuses()
	addPetProps(&whole, [8][2]float64{{4, 450}, {13, 50}})
	scaled.AddFeatureProp(4, 450)
	scaled.AddFeatureProp(13, 0.005)
	for key, want := range scaled.Named {
		if whole.Named[key] != want {
			t.Errorf("%s = %v, want %v", key, whole.Named[key], want)
		}
	}
	for key, want := range scaled.Direct {
		if whole.Direct[key] != want {
			t.Errorf("prop %d = %v, want %v", key, whole.Direct[key], want)
		}
	}
}
