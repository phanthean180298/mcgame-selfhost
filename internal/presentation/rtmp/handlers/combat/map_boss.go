// A click on a boss of the map opens the fight with its whole troop, for the player or for the team of the leader.
package combat

import (
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

func (h *Handler) FightMapBoss(ctx *rtmp.RPCContext, characterID int64, npcID int) (bool, error) {
	if h.combatService == nil || ctx.Connection == nil {
		return false, nil
	}
	boss, ok := h.combatService.MapBoss(npcID)
	if !ok {
		return false, nil
	}
	mapID, _ := ctx.Connection.GetSceneInfo()
	channelID := ctx.Connection.GetChannelID()
	roster := h.eligibleBattleRoster(ctx.Context, characterID, mapID)
	battle, err := h.combatService.StartMapBossBattle(ctx.Context, roster, boss, mapID, channelID, ctx.Connection.IsPlayerInFront())
	if err != nil {
		return true, err
	}
	h.logger.Info("map boss fight started", zap.Int64("character_id", characterID), zap.Int("nid", npcID),
		zap.Int("channel_id", channelID), zap.Int64s("roster", roster), zap.String("battle_id", battle.ID))
	h.notifyBattleStarted(battle)
	return true, nil
}
