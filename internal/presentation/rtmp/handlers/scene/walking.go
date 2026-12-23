// Decides whether a reported position or a gate can really be reached. The saved position is the
// start of every step, so a refused step leaves the player where the server last saw them.
package scene

import (
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

func (h *Handler) walkedTo(ctx *rtmp.RPCContext, characterID int64, mapID, x, y int) bool {
	if !h.sceneService.ValidateTeleport(mapID, x, y) {
		return false
	}
	char, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil {
		return false
	}
	if char.MapID == mapID && !ctx.Connection.Walk(char.PosX, char.PosY, x, y) {
		h.logger.Warn("Step refused: too far for the time",
			zap.Int64("character_id", characterID),
			zap.Int("map_id", mapID),
			zap.Int("from_x", char.PosX), zap.Int("from_y", char.PosY),
			zap.Int("to_x", x), zap.Int("to_y", y))
		return false
	}
	return char.MapID == mapID
}

func (h *Handler) gateInReach(ctx *rtmp.RPCContext, characterID int64, mapID, gateID int) bool {
	gateMap, x, y, known := h.sceneService.GatePosition(gateID)
	if !known || gateMap != mapID {
		return false
	}
	char, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil {
		return false
	}
	return ctx.Connection.CanReach(char.PosX, char.PosY, x, y, rtmp.GateReach)
}
