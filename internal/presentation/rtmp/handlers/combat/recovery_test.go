// Getting up on the spot: with a Hình Nhân for nothing more, without one for 18 of the chosen gold.
package combat

import (
	"testing"

	"mcgame-server/internal/domain/character"
)

func TestStandUp(t *testing.T) {
	cases := map[string]struct {
		price, gold, bound  int64
		chosen              int
		wantUp              bool
		wantGold, wantBound int64
	}{
		"with a stand-in":          {price: 0, chosen: 3, wantUp: true},
		"bought with bound gold":   {price: 18, gold: 5, bound: 18, chosen: 3, wantUp: true, wantGold: 5},
		"bought with free gold":    {price: 18, gold: 20, bound: 9, chosen: 4, wantUp: true, wantGold: 2, wantBound: 9},
		"the chosen gold is short": {price: 18, gold: 99, bound: 17, chosen: 3, wantGold: 99, wantBound: 17},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			char := &character.Character{Gold: tc.gold, GoldBind: tc.bound, SelectedGoldType: tc.chosen}
			if up := standUp(char, tc.price, 100, 50); up != tc.wantUp || (char.CurrentHP == 100) != up {
				t.Fatalf("up %v with %d hp", up, char.CurrentHP)
			}
			if char.Gold != tc.wantGold || char.GoldBind != tc.wantBound {
				t.Fatalf("%d gold, %d bound", char.Gold, char.GoldBind)
			}
		})
	}
}
