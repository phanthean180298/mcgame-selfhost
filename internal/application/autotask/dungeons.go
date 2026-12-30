// The dungeons that can be swept, with the costs, times and reward shares of the client's own tables
// (GamePredef.TASK, EXP_SWEEP and MONEY_SWEEP). A dungeon need not have been
// played before: the owner dropped the original's rule that its last quest is done once first.
// As in the original, every sweep takes the thing that opens the dungeon; "Sứ Giả Mở Phụ Bản" gives it
// for a daily quest, three at once. The owner allows three sweeps of one dungeon a day, all its
// difficulties together ("group" is the number of the easy one).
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
	sweepsPerDay   = 3
)

type dungeon struct {
	group     int
	entry     int
	battles   int
	silver    int64
	gold      int64
	expShare  float64
	paysMoney bool
}

var dungeons = map[int]dungeon{
	1:  {group: 1, entry: 3018, battles: 6, silver: 200000, gold: 9, expShare: 1.5},
	2:  {group: 2, entry: 293, battles: 6, silver: 200000, gold: 9, expShare: 2.8},
	3:  {group: 3, entry: 1973, battles: 6, silver: 200000, gold: 9, expShare: 2.4},
	4:  {group: 4, entry: 2845, battles: 7, silver: 150000, gold: 10, expShare: 1.8},
	5:  {group: 4, entry: 2845, battles: 7, silver: 200000, gold: 10, expShare: 2.28},
	6:  {group: 4, entry: 2845, battles: 8, silver: 250000, gold: 12, expShare: 2.5},
	7:  {group: 7, entry: 2016, battles: 7, silver: 150000, gold: 10, expShare: 2.1},
	8:  {group: 7, entry: 2016, battles: 7, silver: 200000, gold: 10, expShare: 2.6},
	9:  {group: 7, entry: 2016, battles: 8, silver: 250000, gold: 12, expShare: 2.88},
	10: {group: 10, entry: 3444, battles: 7, silver: 150000, gold: 10, expShare: 2.14, paysMoney: true},
	11: {group: 10, entry: 3444, battles: 7, silver: 200000, gold: 10, expShare: 2.85, paysMoney: true},
	12: {group: 10, entry: 3444, battles: 8, silver: 200000, gold: 12, expShare: 3.12, paysMoney: true},
	13: {group: 13, entry: 5973, battles: 7, silver: 100000, gold: 10, expShare: 2.14, paysMoney: true},
	14: {group: 13, entry: 5973, battles: 7, silver: 150000, gold: 10, expShare: 2.85, paysMoney: true},
	15: {group: 13, entry: 5973, battles: 8, silver: 200000, gold: 12, expShare: 3.12, paysMoney: true},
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
