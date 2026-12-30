// What a secret merchant gives. Greeting: one supply chest. Robbing: one random item of the gold shop. 20 gold: one of
// five pets, green or better. 80 gold: a book of passive skills. Source: mc.lezi.com/info.php?id=1764. The page gives no
// list of items to rob and no odds of the colours: both are proposals that Phan has to approve, and the merchants stay
// off in npcplan until then. The quality of a pet is ten times its growth, the most that its colour allows. The fifth pet of the page, a sheep in a tiger skin, is not in the data.
package merchant

import "math/rand/v2"

const (
	supplyChest  = 1385
	passiveBook  = 1370
	petPrice     = 20
	bookPrice    = 80
	oddsOfColour = 100
	greenPet     = 13
	bluePet      = 16
	purplePet    = 20
	orangePet    = 25
)

type colourOdds struct{ quality, share int }

var (
	robItems = []int{5, 14, 15, 47, 48, 49, 298, 721, 790, 1034, 1361, 1402, 1406, 2274, 2297, 2514, 2992, 3400, 3804}
	petKinds = []int{19, 20, 363, 364, 365, 366, 367}
	petOdds  = []colourOdds{{greenPet, 70}, {bluePet, 20}, {purplePet, 8}, {orangePet, 2}}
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
