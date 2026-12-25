// Open-sourced by BaoLT

// Counts a won fight and its beaten monsters for the achievements.
package combat

import (
	"strconv"

	"mcgame-server/internal/infrastructure/rtmp"
)

func countWonFight(ctx *rtmp.RPCContext, beaten map[string]interface{}) {
	if len(beaten) == 0 {
		return
	}
	ctx.Count("fight_win", 0, 1)
	for id, times := range beaten {
		creature, err := strconv.ParseInt(id, 10, 64)
		count, whole := times.(int)
		if err == nil && whole {
			ctx.Count("kill", creature, int64(count))
		}
	}
}
