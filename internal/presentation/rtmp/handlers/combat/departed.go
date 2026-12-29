// Tells those who fled from a group battle how it ended for them. They see the round up to their own fading, then the end
// with result 2, and are no longer told about the battle that goes on.
package combat

import (
	"context"

	combatdomain "mcgame-server/internal/domain/combat"
)

const (
	resultFled     = 2
	behaviorFading = 10170
)

func (h *Handler) SendDepartedHome(ctx context.Context, battle *combatdomain.Battle, rounds [][]map[string]interface{}) {
	if h.combatService == nil {
		return
	}
	for _, own := range h.combatService.CloseForDeparted(ctx, battle) {
		if h.rtmpServer == nil {
			continue
		}
		for _, character := range h.battlePlayerCharacters(own) {
			conn := h.rtmpServer.GetConnectionByCharacterID(character.ID)
			if conn == nil {
				continue
			}
			battle.RemoveWatcher(conn)
			conn.SetBattleID(own.ID)
			_ = conn.SendCallback("onBattlePlayList", roundsUntilGone(rounds, character.Position))
		}
		h.sendBattleEndCallbacks(own)
	}
}

func roundsUntilGone(rounds [][]map[string]interface{}, position int) []interface{} {
	seen := make([]interface{}, 0, len(rounds)+1)
	for _, round := range rounds {
		seen = append(seen, round)
		if fades(round, position) {
			break
		}
	}
	return append(seen, []map[string]interface{}{{"end": true, "type": 0, "result": resultFled}})
}

func fades(round []map[string]interface{}, position int) bool {
	for _, deed := range round {
		if deed["bid"] == behaviorFading && deed["sid"] == position {
			return true
		}
	}
	return false
}
