// What a secret merchant gives. Greeting: one supply chest. Robbing: one random item of the gold shop. 200 gold: a pet of
// the gold shop, green or better. 80 gold: a book of passive skills. Source: mc.lezi.com/info.php?id=1764, which asks 20
// gold for one of five pets. Phan chose on 30 Dec 2026: ten times the price, the pets of the shops 67 and 123 without Võ Sĩ
// Shiba, Jery and the four Tứ Linh, purple 3 % and orange 0.2 %. The merchants stay off in npcplan until Phan has approved
// the rest. The quality of a pet is ten times its growth: blue as in the shop, purple and orange as in most bags.
package merchant

import "math/rand/v2"

const (
	supplyChest  = 1385
	passiveBook  = 1370
	petPrice     = 200
	bookPrice    = 80
	oddsOfColour = 1000
	greenPet     = 13
	bluePet      = 15
	purplePet    = 19
	orangePet    = 25
)

type colourOdds struct{ quality, share int }

var (
	robItems = []int{5, 14, 15, 47, 48, 49, 298, 721, 790, 1034, 1361, 1402, 1406, 2274, 2297, 2514, 2992, 3400, 3804}
	petKinds = []int{71, 87, 91, 447, 455, 486, 487, 488, 721, 722, 728, 735, 776, 876, 903, 953, 1088, 1151, 1177, 1270, 1672, 2071, 2145, 2221, 2249, 2292}
	petOdds  = []colourOdds{{greenPet, 768}, {bluePet, 200}, {purplePet, 30}, {orangePet, 2}}
)

func one(ids []int) int { return ids[rand.IntN(len(ids))] }

func petQuality(roll int) int {
	for _, odds := range petOdds {
		if roll < odds.share {
			return odds.quality
		}
		roll -= odds.share
	}
	return petOdds[0].quality
}
