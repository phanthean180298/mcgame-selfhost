// What a round of a loop quest pays. The quest rows hold no experience; the notes of every loop promise it, more
// for each later round. The scale is the client's own table for twenty rounds (0.095 of the level's basic
// experience per round); silver, promised by two loops, keeps the tenth part that the client's sweep table pays
// next to its experience. The 200 round loop climbs inside every ten rounds and a little with each ten, and gives
// the items its notes name. The mystery chest is left out: nothing says what is in it.
// The divine loop pays divine points instead, a guess of 1000 per round (the first artifact level costs 100000).
package quest

import (
	"math"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/guild"
	"mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/gamedata/predef"
)

const (
	loopExpStep      = 0.095
	loopSilverShare  = 0.1
	loopCycle        = 10
	loopCycleGrowth  = 0.05
	loopItemTable    = 29
	orderLoop        = 4
	petLoop          = 5
	guildLoop        = 2
	practiceLoop     = 6
	demonLoop        = 16
	divineLoop       = 7
	divineStep       = 1000
	fiveGradeBox     = 6997
	finestSoulStone  = 1662
	blackTurtlePill  = 408
	loopMaxPlayerLvl = 160
)

type loopBonus struct {
	exp    float64
	silver float64
	petExp bool
	spirit int64
	guild  guild.Income
	items  []*models.QuestAwardTemplate
}

var longLoopItems = map[int]int{50: fiveGradeBox, 100: finestSoulStone, 150: blackTurtlePill}

func loopBonusFor(loopID, round int) loopBonus {
	if round < 1 {
		return loopBonus{}
	}
	switch loopID {
	case guildLoop:
		return loopBonus{exp: loopExpStep * float64(round), guild: guildRoundIncome(round)}
	case practiceLoop, demonLoop:
		return loopBonus{exp: loopExpStep * float64(round)}
	case petLoop:
		return loopBonus{exp: loopExpStep * float64(round), petExp: true}
	case divineLoop:
		return loopBonus{spirit: divineStep * int64(round)}
	case orderLoop:
		exp := loopExpStep * float64(round)
		return loopBonus{exp: exp, silver: exp * loopSilverShare}
	case longLoop:
		inCycle, cycle := (round-1)%loopCycle+1, (round-1)/loopCycle
		bonus := loopBonus{exp: loopExpStep * float64(inCycle) * (1 + loopCycleGrowth*float64(cycle))}
		if itemID := longLoopItems[round]; itemID > 0 {
			bonus.items = []*models.QuestAwardTemplate{{ItemID: float64(itemID), Num: 1, Type: loopItemTable, B: 1}}
		}
		return bonus
	}
	return loopBonus{}
}

func levelShare(table [loopMaxPlayerLvl + 1]int64, level int, share float64) int64 {
	level = max(0, min(level, loopMaxPlayerLvl))
	return int64(math.Round(float64(table[level]) * share))
}

func loopTotalExp(loopID, rounds, level int) int64 {
	total := int64(0)
	for round := 1; round <= rounds; round++ {
		total += levelShare(predef.BasicGetExp, level, loopBonusFor(loopID, round).exp)
	}
	return total
}

func (b loopBonus) playerExp(char *character.Character) int64 {
	if b.petExp {
		return 0
	}
	return levelShare(predef.BasicGetExp, char.Level, b.exp)
}
