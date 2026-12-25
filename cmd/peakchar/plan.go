// What each peak character wears and which pets it has. Gear is the level 155 to 160 set of the class in the order of
// the wearing places. Gems have their own numbers (1 strength, 2 agility, 4 intelligence, 5 spirit, 6 luck, 7 to 14 resistances). Gems and seals name one property each, because a hole pair with one property twice is refused.
// Phong Thần Bạo Nộ (skill 2613) has no book in the data: it is set by hand on one pet to test it in battle.
package main

import "github.com/google/uuid"

const (
	propHP, propMP, propAttack, propMagic = 1, 2, 4, 5
	peakLevel                             = 160
	gearQuality                           = 25
	gearStars                             = 10
	skillPhongThan                        = 2613
	itemPhongThich                        = 1123
	gemStrength, gemAgility               = 1, 2
	gemIntelligence, gemSpirit, gemLuck   = 4, 5, 6
)

type petPlan struct {
	creature int
	kind     int
	talisman [2]int
	magic    bool
	suit     []int
	books    []int
	byHand   []int
}

type plan struct {
	account uuid.UUID
	name    string
	class   int
	level   int
	lean    int
	attack  int
	spend   string
	gear    []int
	weapon  int
	pet     petPlan
}

var (
	commonBooks = []int{3216, 3218, 3219, 3220, 3223, 3224, 3470, 3471, 3472, 3473, 2256}

	physicalBooks = append([]int{3222}, commonBooks...)

	gemOf = map[int]int{1: 62, 2: 64, 4: 61, 5: 63, 6: 97, 7: 101, 8: 98, 9: 99, 10: 103, 11: 102, 12: 104, 13: 100, 14: 2250}

	plans = []plan{
		{
			account: uuid.MustParse("4eb86455-b066-49b3-b546-104a69bfb424"), name: "PeakChienBinh", class: 1, level: peakLevel, attack: propAttack, spend: "strength",
			gear:   []int{2098, 2101, 2142, 2099, 2100, 2138, 2148, 2134, 2135, 2103, 2141, 2102},
			weapon: 1348, pet: petPlan{creature: 2293, kind: 1, talisman: [2]int{2414, 2415}, books: append([]int{1550}, physicalBooks...)},
		},
		{
			account: uuid.MustParse("0e3ec40e-7d0d-4f51-bcff-f989ce215502"), name: "PeakXaThu", class: 4, level: peakLevel, attack: propAttack, spend: "strength",
			gear:   []int{2116, 2119, 2144, 2117, 2118, 2138, 2150, 2134, 2135, 2121, 2141, 2120},
			weapon: 1351, pet: petPlan{creature: 1419, kind: 1, books: append([]int{itemPhongThich, 1124, 1125}, physicalBooks...)},
		},
		{
			account: uuid.MustParse("db2e0930-7311-4d98-9104-c6413e86931e"), name: "PeakDanhY", class: 3, level: peakLevel, attack: propMagic, spend: "intelligence",
			gear:   []int{2110, 2113, 2143, 2111, 2112, 2140, 2149, 2136, 2137, 2115, 2139, 2114},
			weapon: 1350, pet: petPlan{creature: 2146, kind: 1, books: append([]int{2080}, physicalBooks...), byHand: []int{skillPhongThan}},
		},
	}
)

func gemProps(attack int) []int {
	return append(forAttack(attack, []int{gemStrength, gemAgility}, []int{gemIntelligence, gemSpirit}), gemLuck, 7, 8, 9, 10, 11, 13, 14)
}
