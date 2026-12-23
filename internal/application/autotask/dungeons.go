// The dungeons that can be swept, with the costs, times and reward shares of the client's own tables
// (GamePredef.TASK, EXP_SWEEP and MONEY_SWEEP). The last quest of a dungeon must be done once first.
// Dungeon 16 has no reward table in the client, so it stays closed.
package autotask

import (
	"math"
	"time"

	"mcgame-server/internal/gamedata/predef"
)

const (
	battleTime     = 180 * time.Second
	silverShare    = 0.3
	silverBattles  = 5
	sweepBookItem  = 3630
	firstFreeLevel = 100
	moreFreeLevel  = 120
)

type dungeon struct {
	battles   int
	silver    int64
	gold      int64
	expShare  float64
	paysMoney bool
	lastQuest int
}

var dungeons = map[int]dungeon{
	1:  {battles: 6, silver: 200000, gold: 9, expShare: 1.5, lastQuest: 5243},
	2:  {battles: 6, silver: 200000, gold: 9, expShare: 2.8, lastQuest: 1463},
	3:  {battles: 6, silver: 200000, gold: 9, expShare: 2.4, lastQuest: 3821},
	4:  {battles: 7, silver: 150000, gold: 10, expShare: 1.8, lastQuest: 5188},
	5:  {battles: 7, silver: 200000, gold: 10, expShare: 2.28, lastQuest: 5188},
	6:  {battles: 8, silver: 250000, gold: 12, expShare: 2.5, lastQuest: 5188},
	7:  {battles: 7, silver: 150000, gold: 10, expShare: 2.1, lastQuest: 3992},
	8:  {battles: 7, silver: 200000, gold: 10, expShare: 2.6, lastQuest: 3992},
	9:  {battles: 8, silver: 250000, gold: 12, expShare: 2.88, lastQuest: 3992},
	10: {battles: 7, silver: 150000, gold: 10, expShare: 2.14, paysMoney: true, lastQuest: 5452},
	11: {battles: 7, silver: 200000, gold: 10, expShare: 2.85, paysMoney: true, lastQuest: 5452},
	12: {battles: 8, silver: 200000, gold: 12, expShare: 3.12, paysMoney: true, lastQuest: 5452},
	13: {battles: 7, silver: 100000, gold: 10, expShare: 2.14, paysMoney: true, lastQuest: 50336},
	14: {battles: 7, silver: 150000, gold: 10, expShare: 2.85, paysMoney: true, lastQuest: 50336},
	15: {battles: 8, silver: 200000, gold: 12, expShare: 3.12, paysMoney: true, lastQuest: 50336},
}

func (d dungeon) length() time.Duration {
	return time.Duration(d.battles) * battleTime
}

func (d dungeon) reward(level, battles int) (exp, boundSilver int64) {
	level = min(max(level, 0), len(predef.BasicGetExp)-1)
	exp = int64(battles) * int64(math.Round(float64(predef.BasicGetExp[level])*d.expShare))
	if d.paysMoney {
		boundSilver = int64(min(battles, silverBattles)) * int64(math.Round(float64(predef.BasicGetMoney[level])*silverShare))
	}
	return exp, boundSilver
}

func (d dungeon) finishPrice(elapsed time.Duration) int64 {
	left := d.length() - elapsed
	if left <= 0 {
		return 0
	}
	return int64(math.Ceil(float64(d.gold) * float64(left) / float64(d.length())))
}

func freeSweeps(level int) int {
	switch {
	case level >= moreFreeLevel:
		return 2
	case level >= firstFreeLevel:
		return 1
	default:
		return 0
	}
}
