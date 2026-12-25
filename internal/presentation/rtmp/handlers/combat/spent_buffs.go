// Tells the client which food buffs the finished battle used up: a new count for those that go on, and
// their end, with fresh stats, for the others.
package combat

import (
	domainbuff "mcgame-server/internal/domain/buff"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/rtmp"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"
)

func (h *Handler) sendSpentBuffs(ctx *rtmp.RPCContext, char *domainchar.Character, buffs []*domainbuff.Buff) {
	ended := false
	for _, b := range buffs {
		if b.BattlesLeft != nil && *b.BattlesLeft > 0 {
			_ = ctx.Connection.SendCallback("upLongBuff", map[string]interface{}{
				"id": b.ID, "bid": b.BuffID, "type": b.BuffType, "battleLeft": *b.BattlesLeft,
			})
			continue
		}
		ended = true
		_ = ctx.Connection.SendCallback("delBuff", b.ID)
	}
	if ended && h.itemService != nil {
		rtmputils.SendStatRefreshUPP(ctx, h.itemService, char)
	}
}
