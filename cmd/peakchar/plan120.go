// The peak characters of level 120, on the accounts peak4, peak5 and peak6. PeakPhan120 lives by striking back: a warrior with
// Hắc Nhân Mã, which hits back at every blow and also answers with Sáng Thế Chi Phá. PeakLien120 lives by chained blows:
// a hunter with Thỏ Baby. PeakKiem120 is a knight with the same pet, because the data gives chain
// to no other class: Liên Hoàn Quyết +29 and the sword +4. Gear, medals, star palace, awakening, skills and pets (5 levels above the owner) stop at what
// level 120 allows. Features whose tables name no level are full. The skills of rebirth (6047 to 6157) are left out: the
// server has no way to be reborn. A plan can lean to one property (strike back 10, chain 12), which then takes the
// free places of medals, talents, pet souls, pet stones and monster hearts.
package main

import "github.com/google/uuid"

const (
	levelOf120                = 120
	propCounter, propCombo    = 10, 12
	rebirthFirst, rebirthLast = 6047, 6157
	nearTop                   = 9
	starsFrom, starsEvery     = 75, 5
	starsTop                  = 12
	soulCounter               = 700
	soulPierce                = 840
	soulAttack, soulMagic     = 100, 150
	stoneCounter              = 60
	stoneMagic                = 24
	stoneFree, stoneAttack    = 6, 1
)

var plans120 = []plan{
	{
		account: uuid.MustParse("7a1c0f52-3f0e-4c53-9d3b-1f6a5b0e1204"), name: "PeakPhan120", class: 1, level: levelOf120, lean: propCounter, attack: propAttack, spend: "strength",
		gear:   []int{1079, 1097, 1067, 1085, 1091, 1120, 1073, 1116, 1118, 1109, 1122, 1103},
		weapon: 1348, pet: petPlan{creature: 1677, kind: 4, magic: true, talisman: [2]int{1938, 1939}, suit: []int{1288, 1298, 1293, 1313, 1303, 1308},
			books: []int{1672, 3216, 3219, 3220, 3221, 3225, 3226, 3471, 3612}},
	},
	{
		account: uuid.MustParse("c2f7d1b8-6a94-4d0e-8b25-90e47c3a1205"), name: "PeakLien120", class: 5, level: levelOf120, lean: propCombo, attack: propAttack, spend: "strength",
		gear:   []int{1081, 1099, 1072, 1087, 1093, 1120, 1078, 1116, 1118, 1111, 1122, 1105},
		weapon: 1352, pet: petPlan{creature: 1423, kind: 4, magic: true, talisman: [2]int{1688, 1689}, suit: []int{1258, 1268, 1263, 1283, 1273, 1278},
			books: []int{1621, 1673, 1622, 3216, 3219, 3220, 3224, 3471, 3473}},
	},
	{
		account: uuid.MustParse("5e83b6a4-91cd-4f27-a1d6-3b0c8e2f1206"), name: "PeakKiem120", class: 6, level: levelOf120, lean: propCombo, attack: propAttack, spend: "strength",
		gear:   []int{1082, 1100, 1070, 1088, 1094, 1120, 1076, 1116, 1118, 1112, 1122, 1106},
		weapon: 1353, pet: petPlan{creature: 1423, kind: 4, magic: true, talisman: [2]int{1688, 1689}, suit: []int{1258, 1268, 1263, 1283, 1273, 1278},
			books: []int{1621, 1673, 1622, 3216, 3219, 3220, 3224, 3471, 3473}},
	},
}

func (p plan) takesSkill(id, level int) bool {
	if p.level == peakLevel {
		return level == skillTop
	}
	return level >= nearTop && (id < rebirthFirst || id > rebirthLast)
}

func (p plan) leaning(plain, counter, combo int) int {
	switch p.lean {
	case propCounter:
		return counter
	case propCombo:
		return combo
	}
	return plain
}

func (p plan) petStone(place int) int {
	if place == stoneFree {
		return p.leaning(petStones[place], stoneCounter, petStones[place])
	}
	if place == stoneAttack && p.pet.magic {
		return stoneMagic
	}
	return petStones[place]
}

func (w *world) leanSoul(gem int, p plan) int {
	if gem == soulPierce {
		return p.leaning(gem, soulCounter, gem)
	}
	if gem == soulAttack && p.pet.magic {
		return soulMagic
	}
	return gem
}

func (w *world) medalAt(id, level int) int {
	for row := w.data.GetMedal(id); row != nil && int(row.Clevel) > level; row = w.data.GetMedal(id) {
		id--
	}
	return id
}

func starsAt(level int) int {
	return min(starsTop, (level-starsFrom)/starsEvery)
}

func (w *world) awakeningAt(level int) int {
	reached := 0
	for next := w.data.GetAwakening(reached + 1); next != nil && int(next.ReqLevel) <= level; next = w.data.GetAwakening(reached + 1) {
		reached++
	}
	return reached
}
