// Changing the channel while playing. The original client connected again and came back on the same map.
// Here the connection stays and the player leaves the map of one channel for that of the other.
// Copy maps and guild maps cannot be shared between channels, so from there the player goes to the town,
// which inInstanceMap tells the client before it asks. A fight, a full channel and a closed one refuse the change.
// The element chain of the Marksman is forgotten with the channel (reference folder of Phan, Combo_Xạ_Thủ).
// The group is left for good before the change (decision of Phan, 30 Dec 2026): members of one group share one channel.
package scene

import (
	"context"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/rtmp"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	townMapID      = 9
	townX          = 2057
	townY          = 1309
	guildMapID     = 49
	lineStatusOpen = 10
	noteNoChannel  = "Kênh này đang đóng, vui lòng chọn kênh khác."
	noteFullLine   = "Kênh này đã đầy, vui lòng chọn kênh khác để vào game."
	noteSameLine   = "Đang vào game ở kênh này."
	noteInFight    = "Đang chiến đấu, không thể chuyển kênh."
)

type lineLister interface {
	GetLineList(ctx context.Context) ([]map[string]interface{}, error)
}

func (h *Handler) SetLineListProvider(lines lineLister) { h.lines = lines }

type chainForgetter interface {
	ForgetChain(charID int64)
}

func (h *Handler) SetChainForgetter(chains chainForgetter) { h.chains = chains }

func (h *Handler) SetGroupLeaver(leave func(ctx context.Context, charID int64) error) {
	h.leaveGroup = leave
}

func (h *Handler) InInstanceMap(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	mapID, _ := ctx.Connection.GetSceneInfo()
	return h.isOwnMap(mapID), nil
}

func (h *Handler) isOwnMap(mapID int) bool {
	if mapID == guildMapID {
		return true
	}
	if h.gameData == nil {
		return false
	}
	place := h.gameData.GetMap(mapID)
	return place != nil && place.CopyFlag != 0
}

func (h *Handler) ChangeLine(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	wanted, ok := args[0].(float64)
	if !ok || wanted != float64(int(wanted)) {
		return nil, pkgerrors.ErrInvalidArgs
	}
	line := int(wanted)
	conn := ctx.Connection
	mapID, characterID := conn.GetSceneInfo()
	if mapID <= 0 || characterID <= 0 {
		return nil, pkgerrors.ErrUnauthorized
	}
	note, err := h.refuseLine(ctx, line)
	if err != nil {
		return nil, err
	}
	if note != "" {
		return nil, conn.SendCallback("onMidNote", note)
	}
	return nil, h.moveToLine(ctx, line, mapID, characterID)
}

func (h *Handler) refuseLine(ctx *rtmp.RPCContext, line int) (string, error) {
	if ctx.Connection.IsInBattle() {
		return noteInFight, nil
	}
	if ctx.Connection.GetChannelID() == line {
		return noteSameLine, nil
	}
	if h.lines == nil {
		return noteNoChannel, nil
	}
	lines, err := h.lines.GetLineList(ctx.Context)
	if err != nil {
		return "", err
	}
	for _, each := range lines {
		if each["id"] != line {
			continue
		}
		clients, _ := each["clients"].(int)
		most, _ := each["max"].(int)
		if each["status"] != lineStatusOpen {
			return noteNoChannel, nil
		}
		if most > 0 && clients >= most {
			return noteFullLine, nil
		}
		return "", nil
	}
	return noteNoChannel, nil
}

func (h *Handler) moveToLine(ctx *rtmp.RPCContext, line, oldMapID int, characterID int64) error {
	conn := ctx.Connection
	char, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil {
		return err
	}
	spot := character.Position{MapID: oldMapID, X: char.PosX, Y: char.PosY}
	if h.isOwnMap(oldMapID) {
		spot = character.Position{MapID: townMapID, X: townX, Y: townY}
		if err := h.charService.UpdatePosition(ctx.Context, characterID, spot); err != nil {
			return err
		}
	}
	if h.leaveGroup != nil {
		if err := h.leaveGroup(ctx.Context, characterID); err != nil {
			return err
		}
	}
	oldLine := conn.GetChannelID()
	h.sceneManager.BroadcastToScene(oldLine, oldMapID, conn.ID, "onCharLeaveScene", characterID)
	h.sceneManager.RemoveFromScene(oldLine, oldMapID, conn.ID)
	conn.SetChannelID(line)
	if h.chains != nil {
		h.chains.ForgetChain(characterID)
	}
	conn.SetSceneInfo(spot.MapID, characterID)
	h.sceneManager.AddToScene(line, spot.MapID, conn)

	char.MapID, char.PosX, char.PosY = spot.MapID, spot.X, spot.Y
	_ = rtmputils.UpsertSocialPresenceFromCharacter(ctx.Context, h.presenceStore, char, line)
	h.logger.Info("channel changed", zap.Int64("character_id", characterID),
		zap.Int("from", oldLine), zap.Int("to", line), zap.Int("map", spot.MapID))

	conn.ResetSceneEntryRateLimits()
	if err := conn.SendCallback("onChangeLine", line); err != nil {
		return err
	}
	if err := h.sendSceneResetCallbacks(conn); err != nil {
		return err
	}
	if err := conn.SendCallback("onSceneEnter", spot.MapID, spot.X, spot.Y, -1); err != nil {
		return err
	}
	h.scenePopulationDeps().PushOnCreateChars(ctx.Context, conn, line, spot.MapID, characterID)
	look := h.sceneService.GetCharacterForClient(char)
	h.attachShowPetObject(ctx.Context, characterID, look)
	h.sceneManager.BroadcastToScene(line, spot.MapID, conn.ID, "onScenePlayerEntered", look)
	return nil
}
