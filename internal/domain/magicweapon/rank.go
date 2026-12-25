// Rank (Vòng 1 to 8), level color and spirit price of magic weapons, copied from the client tables
// ARTIFACT_QUALITY, ARTIFACT_QUALITY_ARR and SPIRITUALITY_COST. The rank is not stored: it is the share of the
// template number, 30% for the first and 90% for the seventh, the weapon has. A level never changes that share; the tooltip multiplies it by the growth table.
package magicweapon

import (
	"math"

	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
)

const (
	StageEightMax      = 2.0
	tenthsBelowRankOne = 2
	RankSeven          = 7
	rankEight          = 8

	resolveRefundPercent = 40
	transferPricePercent = 10
	levelsPerColor       = 3
	highestColor         = 5
)

var spiritPrices = [...]int64{
	0, 400000, 792000, 1440000, 2470000, 4032000, 6300000, 9472000, 13770000, 19440000, 26752000,
	36000000, 47502000, 61600000, 78660000, 99072000, 111360000, 124416000, 138240000, 152832000, 168192000,
}

func SpiritPrice(level int) int64 {
	if level < 1 || level >= len(spiritPrices) {
		return 0
	}
	return spiritPrices[level]
}

func SpiritRefund(level int) int64 {
	var spent int64
	for reached := 1; reached <= level; reached++ {
		spent += SpiritPrice(reached)
	}
	return spent * resolveRefundPercent / 100
}

func TransferPrice(level int) int64 {
	return SpiritPrice(level) * transferPricePercent / 100
}

func LevelColorCode(level int) int {
	if level <= levelsPerColor {
		return 1
	}
	return min(highestColor, (level-1)/levelsPerColor+1)
}

func RankLimit(templateNum float64, rank int) float64 {
	tenths := float64(min(max(rank, 1), RankSeven) + tenthsBelowRankOne)
	return math.Floor(templateNum * tenths / 10)
}

func Rank(num, templateNum float64) int {
	if templateNum <= 0 || num <= 0 {
		return 0
	}
	if num >= templateNum*StageEightMax {
		return rankEight
	}
	for rank := 1; rank < RankSeven; rank++ {
		if num <= RankLimit(templateNum, rank) {
			return rank
		}
	}
	return RankSeven
}

func rollWhole(low, high float64, random func() float64) float64 {
	return low + math.Floor(random()*(high-low+1))
}

func rollRank(templateNum float64, rank int, random func() float64) float64 {
	top := RankLimit(templateNum, rank)
	if rank <= 1 {
		return top
	}
	return rollWhole(min(RankLimit(templateNum, rank-1)+1, top), top, random)
}

func RollAnyRank(templateNum float64, random func() float64) float64 {
	return rollWhole(RankLimit(templateNum, 1), RankLimit(templateNum, RankSeven), random)
}

func SetRank(it *item.Item, tpl *models.EquiptTemplateTemplate, rank int, random func() float64) {
	if !IsMainTemplate(tpl) {
		return
	}
	SetPropFloat(it, PropKeyMainPropNum1, rollRank(tpl.MainPropNum1, rank, random))
	SetPropFloat(it, PropKeyMainPropNum2, rollRank(tpl.MainPropNum2, rank, random))
}
