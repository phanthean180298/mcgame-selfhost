// What whole sets and linked sets of decoration shapes add, and what the panel is told about them.
package dress

import (
	"strconv"
	"testing"

	domainchar "mcgame-server/internal/domain/character"
)

func shapesUpTo(first, last int) map[string]interface{} {
	owned := map[string]interface{}{}
	for id := first; id <= last; id++ {
		owned[strconv.Itoa(id)] = id
	}
	return owned
}

func TestWholeSetsAndLinksAddTheirStats(t *testing.T) {
	cases := []struct {
		name              string
		first, last       int
		hp, attack, speed int
	}{
		{"three shapes of a set give nothing", 1, 3, 0, 0, 0},
		{"Solomon alone", 1, 4, 500, 0, 0},
		{"Solomon and Thanh De with their link", 1, 8, 1300, 200, 0},
		{"Mong Ma alone", 9, 12, 0, 100, 0},
		{"Mong Ma and Tan Xuan with their link", 9, 16, 0, 240, 220},
		{"Hoang De has no link", 17, 20, 1400, 0, 0},
		{"all five", 1, 20, 2700, 440, 220},
	}
	for _, c := range cases {
		bonuses := domainchar.NewEquipmentStatBonuses()
		addSuitBonuses(&bonuses, shapesUpTo(c.first, c.last))
		want := map[int]int{propHP: c.hp, propPhysical: c.attack, propMagic: c.attack, propSpeed: c.speed}
		for prop, amount := range want {
			if got := bonuses.Flat[domainchar.NormalizeCharacterPropType(prop)]; got != amount {
				t.Errorf("%s: prop %d gives %v, want %v", c.name, prop, got, amount)
			}
		}
	}
}

func TestLinksGoBothWays(t *testing.T) {
	for suit, want := range map[int]int{suitSolomon: suitThanhDe, suitThanhDe: suitSolomon, suitMongMa: suitTanXuan, suitTanXuan: suitMongMa, suitHoangDe: 0} {
		if got, _ := linkOf(suit); got != want {
			t.Errorf("suit %d is linked with %d, want %d", suit, got, want)
		}
	}
}
