// The hidden growth of the last four stars, from the tip of the original client (TipCre.as): 0.1, 0.3, 0.35 and 0.4 at 9, 10,
// 11 and 12 stars, on top of what the pills gave. Twelve stars of 0.13 count as 1.96, and the stats of the pet use that sum.
package pet

import (
	"math"
	"testing"
)

func TestLastStarsAddHiddenGrowth(t *testing.T) {
	want := map[int]float64{0: 0, 8: 1.04, 9: 1.27, 10: 1.6, 11: 1.78, 12: 1.96}
	for stars, added := range want {
		p := &Pet{GrowRate: 2.5, GrowRateAdd: float64(stars) * 0.13, UpgradeNum: stars, CreatureData: map[string]interface{}{"id": 1}}
		if got := p.petGrowthScale(); math.Abs(got-2.5-added) > 1e-9 {
			t.Errorf("%d stars: growth scale %v, want %v", stars, got, 2.5+added)
		}
	}
}
