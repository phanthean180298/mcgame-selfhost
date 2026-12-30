// Open-sourced by BaoLT

// The maze has no portals in the game data. Its portals belong to one player and are made by the maze
// itself, so gate ids of the maze are handed to it before the normal gate lookup.
package scene

import (
	"context"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/rtmp"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"

	"go.uber.org/zap"
)

const (
	mazeFirstMap   = 2007
	mazeLastMap    = 2009
	clientCopyBase = 2000000
)

type mazeGates interface {
	TakeMazeGate(ctx *rtmp.RPCContext, characterID int64, mapID, gateID int) (bool, error)
	ShowMazeGates(ctx context.Context, conn *rtmp.Connection, characterID int64, mapID int)
	WorldBossOpen() bool
}

func mazeCopyID(mapID int, characterID int64) int64 {
	if mapID < mazeFirstMap || mapID > mazeLastMap {
		return -1
	}
	return clientCopyBase + characterID
}

func (h *Handler) SetMazeGates(maze mazeGates) {
	h.maze = maze
}

func (h *Handler) NearPoint(ctx *rtmp.RPCContext, characterID int64, x, y int) bool {
	char, err := h.charService.GetByID(ctx.Context, characterID)
	return err == nil && ctx.Connection.CanReach(char.PosX, char.PosY, x, y, rtmp.GateReach)
}

func (h *Handler) NearWanderer(ctx *rtmp.RPCContext, characterID int64, x, y, roam int) bool {
	char, err := h.charService.GetByID(ctx.Context, characterID)
	return err == nil && ctx.Connection.CanReach(char.PosX, char.PosY, x, y, rtmp.GateReach+float64(roam))
}

func (h *Handler) SafePoint(mapID int) (x, y int) {
	return h.sceneService.GetSafePoint(mapID)
}

func (h *Handler) MoveCharacter(ctx *rtmp.RPCContext, characterID int64, mapID, x, y int) error {
	oldMapID, _ := ctx.Connection.GetSceneInfo()
	channelID := ctx.Connection.GetChannelID()
	if oldMapID != 0 {
		h.sceneManager.BroadcastToScene(channelID, oldMapID, ctx.ConnID, "onCharLeaveScene", characterID)
	}
	ctx.Connection.SetSceneInfo(mapID, characterID)
	h.sceneManager.MoveToScene(channelID, oldMapID, mapID, ctx.Connection)
	if err := h.charService.UpdatePosition(ctx.Context, characterID, character.Position{MapID: mapID, X: x, Y: y}); err != nil {
		return err
	}
	_ = rtmputils.UpsertSocialPresence(ctx.Context, h.presenceStore, characterID, "", mapID, x, y, channelID)
	if err := h.sendSceneResetCallbacks(ctx.Connection); err != nil {
		h.logger.Warn("maze scene not reset", zap.Int64("character_id", characterID), zap.Error(err))
	}
	ctx.Connection.ResetSceneEntryRateLimits()
	if err := ctx.Connection.SendCallback("onSceneEnter", mapID, x, y, mazeCopyID(mapID, characterID)); err != nil {
		return err
	}
	h.scenePopulationDeps().PushOnCreateChars(ctx.Context, ctx.Connection, channelID, mapID, characterID)
	h.groupTransportDeps().SettleLater(characterID)
	return nil
}
