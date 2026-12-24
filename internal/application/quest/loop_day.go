// When a loop quest can be taken again. The notes of five loops say the player has to wait for the next day after
// giving up or finishing; the others wait for the time in their row.
package quest

import (
	"time"

	"mcgame-server/internal/domain/quest"
)

var dailyLoops = map[int]bool{guildLoop: true, orderLoop: true, petLoop: true, practiceLoop: true, demonLoop: true}

func loopReady(state *quest.LoopState, refreshSeconds int, now time.Time) bool {
	if !dailyLoops[state.LoopID] {
		return now.UnixMilli() >= state.CooldownEndsAtMs(refreshSeconds)
	}
	year, month, day := time.UnixMilli(state.TakeDateMs).In(now.Location()).Date()
	return !now.Before(time.Date(year, month, day+1, 0, 0, 0, 0, now.Location()))
}
