// Open-sourced by BaoLT

// Opens the battle screen for a battle that starts from a panel instead of a monster on the map.
package activity

import (
	"fmt"

	combatdomain "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

func (h *Handler) openMenuBattle(ctx *rtmp.RPCContext, characterID int64, battle *combatdomain.Battle) {
	if ctx.Connection != nil {
		battle.AddWatcher(ctx.Connection)
		ctx.Connection.SetBattleID(battle.ID)
	}
	if h.battleService != nil {
		h.battleService.SetTurnDeadline(battle.ID, fmt.Sprintf("%d", characterID), ctx.Connection)
	}

	battleDTO := battle.ToDTO()
	cList := battleDTO["cList"]
	onBattleStartData := map[string]interface{}{
		"battleFieldId": battle.BattleFieldID,
		"cList":         cList,
		"guest":         false,
		"sneakFlag":     0,
		"bossFlag":      false,
		"airBattle":     false,
	}

	sendBossDailyBattleStartCallbacks(ctx, characterID, battle.Participants, h.logger)

	if ctx.Connection != nil {
		if callbackErr := ctx.Connection.SendCallback("onBattleStart", onBattleStartData); callbackErr != nil {
			h.logger.Error("failed to send onBattleStart callback",
				zap.Uint32("conn_id", ctx.ConnID),
				zap.Error(callbackErr))
		}
	}
}
