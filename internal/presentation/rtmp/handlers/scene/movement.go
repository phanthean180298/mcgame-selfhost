// Open-sourced by BaoLT

// Scene movement, teleport, and mobility handlers.
// A member of a group is held back only while the leader stands on the same map and channel.
package scene

import (
	"context"
	"errors"
	"strconv"
	"time"

	"mcgame-server/internal/domain/character"
	domaingroup "mcgame-server/internal/domain/group"
	"mcgame-server/internal/infrastructure/rtmp"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const ()

func (h *Handler) UpdatePosition(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 2 {
		return nil, pkgerrors.ErrInvalidArgs
	}

	var x int
	var y int
	switch v := args[0].(type) {
	case float64:
		x = rtmputils.SafeFloat64ToInt(v)
	case int:
		x = v
	}
	switch v := args[1].(type) {
	case float64:
		y = rtmputils.SafeFloat64ToInt(v)
	case int:
		y = v
	}

	var dir int
	if len(args) >= 5 {
		switch v := args[4].(type) {
		case float64:
			dir = rtmputils.SafeFloat64ToInt(v)
		case int:
			dir = v
		}
	}

	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}

	if h.groupService != nil {
		if err := h.checkGroupMovementRestriction(ctx.Context, characterID); err != nil {
			_ = ctx.Connection.SendCallback("onMidNote", "Đã ở trong nhóm phải nghe lời nhóm trưởng")
			return map[string]interface{}{
				"success": false,
				"error":   "Cannot move while in group (must follow leader)",
			}, nil
		}
	}

	currentMapID, _ := ctx.Connection.GetSceneInfo()
	if currentMapID == 0 {
		char, err := h.charService.GetByID(ctx.Context, characterID)
		if err != nil {
			return nil, err
		}
		currentMapID = char.MapID
	}

	if !h.walkedTo(ctx, characterID, currentMapID, x, y) {
		return nil, nil
	}
	pos := character.Position{MapID: currentMapID, X: x, Y: y, Direction: dir}
	if err := h.charService.UpdatePosition(ctx.Context, characterID, pos); err != nil {
		return nil, err
	}
	h.syncGroupMemberPositions(ctx.Context, characterID, pos)
	_ = rtmputils.UpsertSocialPresence(ctx.Context, h.presenceStore, characterID, "", currentMapID, x, y, ctx.Connection.GetChannelID())

	posUpdate := map[string]interface{}{
		"callByUdcp": true,
		"id":         characterID,
		"x":          x,
		"y":          y,
		"route":      [][]int{{x, y}},
	}
	h.attachGroupMovementState(ctx.Context, characterID, posUpdate)
	h.sceneManager.BroadcastToScene(ctx.Connection.GetChannelID(), currentMapID, ctx.ConnID, "onCR", posUpdate)

	return nil, nil
}

func (h *Handler) UpdatePositionRun(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}

	data, ok := args[0].(map[string]interface{})
	if !ok {
		return nil, pkgerrors.ErrInvalidArgs
	}

	var x int
	var y int
	var route interface{}
	if xVal, exists := data["x"]; exists {
		switch v := xVal.(type) {
		case float64:
			x = rtmputils.SafeFloat64ToInt(v)
		case int:
			x = v
		}
	}
	if yVal, exists := data["y"]; exists {
		switch v := yVal.(type) {
		case float64:
			y = rtmputils.SafeFloat64ToInt(v)
		case int:
			y = v
		}
	}
	if routeVal, exists := data["route"]; exists {
		route = routeVal
	}

	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}

	if ctx.Connection.IsInBattle() {
		return map[string]interface{}{
			"success": false,
			"error":   "Cannot move while in battle",
		}, nil
	}

	if h.groupService != nil {
		if err := h.checkGroupMovementRestriction(ctx.Context, characterID); err != nil {
			_ = ctx.Connection.SendCallback("onMidNote", "Đã ở trong nhóm phải nghe lời nhóm trưởng")
			return map[string]interface{}{
				"success": false,
				"error":   "Cannot move while in group (must follow leader)",
			}, nil
		}
	}

	currentMapID, _ := ctx.Connection.GetSceneInfo()
	if currentMapID == 0 {
		char, err := h.charService.GetByID(ctx.Context, characterID)
		if err != nil {
			return nil, err
		}
		currentMapID = char.MapID
	}

	if !h.walkedTo(ctx, characterID, currentMapID, x, y) {
		return nil, nil
	}
	pos := character.Position{MapID: currentMapID, X: x, Y: y, Direction: 0}
	if err := h.charService.UpdatePosition(ctx.Context, characterID, pos); err != nil {
		return nil, err
	}
	h.syncGroupMemberPositions(ctx.Context, characterID, pos)
	_ = rtmputils.UpsertSocialPresence(ctx.Context, h.presenceStore, characterID, "", currentMapID, x, y, ctx.Connection.GetChannelID())

	posUpdate := map[string]interface{}{"id": characterID, "x": x, "y": y}
	if route != nil {
		posUpdate["route"] = route
	} else {
		posUpdate["route"] = [][]int{{x, y}}
	}
	h.attachGroupMovementState(ctx.Context, characterID, posUpdate)
	h.sceneManager.BroadcastToScene(ctx.Connection.GetChannelID(), currentMapID, ctx.ConnID, "onCR", posUpdate)

	return nil, nil
}

func (h *Handler) ToMovable(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}

	mapID, _ := ctx.Connection.GetSceneInfo()
	if mapID == 0 {
		char, err := h.charService.GetByID(ctx.Context, characterID)
		if err != nil {
			return rtmp.ErrorToResponse(err), nil
		}
		mapID = char.MapID
	}

	if len(args) != 0 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	if ctx.Connection.IsInBattle() {
		return nil, pkgerrors.ErrInBattle
	}

	safeX, safeY := h.sceneService.GetSafePoint(mapID)
	if !h.sceneService.ValidateTeleport(mapID, safeX, safeY) {
		return nil, pkgerrors.ErrInvalidTeleport
	}

	pos := character.Position{MapID: mapID, X: safeX, Y: safeY, Direction: 0}
	if err := h.charService.UpdatePosition(ctx.Context, characterID, pos); err != nil {
		return rtmp.ErrorToResponse(err), nil
	}
	_ = rtmputils.UpsertSocialPresence(ctx.Context, h.presenceStore, characterID, "", mapID, safeX, safeY, ctx.Connection.GetChannelID())

	posUpdate := map[string]interface{}{"cid": characterID, "posX": safeX, "posY": safeY}
	h.sceneManager.BroadcastToScene(ctx.Connection.GetChannelID(), mapID, ctx.ConnID, "onCharTeleport", posUpdate)

	return map[string]interface{}{
		"success":    true,
		"mapId":      mapID,
		"posX":       safeX,
		"posY":       safeY,
		"sceneReady": true,
	}, nil
}

func (h *Handler) ToSafe(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}

	currentRoomID, _ := ctx.Connection.GetSceneInfo()
	if currentRoomID == 0 {
		char, err := h.charService.GetByID(ctx.Context, characterID)
		if err != nil {
			return rtmp.ErrorToResponse(err), nil
		}
		currentRoomID = char.MapID
	}

	safeX, safeY := h.sceneService.GetSafePoint(currentRoomID)

	pos := character.Position{MapID: currentRoomID, X: safeX, Y: safeY, Direction: 0}
	if err := h.charService.UpdatePosition(ctx.Context, characterID, pos); err != nil {
		return rtmp.ErrorToResponse(err), nil
	}
	_ = rtmputils.UpsertSocialPresence(ctx.Context, h.presenceStore, characterID, "", currentRoomID, safeX, safeY, ctx.Connection.GetChannelID())

	char, charErr := h.charService.GetByID(ctx.Context, characterID)
	if charErr == nil && char.CurrentHP <= 0 {
		maxHP, maxMP := char.MaxHP, char.MaxMP
		if h.itemService != nil {
			maxHP, maxMP = h.itemService.EffectiveMax(ctx.Context, char)
		}
		char.CurrentHP, char.CurrentMP = maxHP, maxMP
		if char.CurrentHP < 1 {
			char.CurrentHP = 1
		}
		if err := h.charService.Save(ctx.Context, char); err != nil {
			h.logger.Warn("Failed to save character after toSafe revive", zap.Error(err))
		}
	}
	if charErr == nil {
		ctx.Connection.SendCallback("onUPP", map[string]interface{}{
			"currentHp": char.CurrentHP,
			"currentMp": char.CurrentMP,
		})
	}

	posUpdate := map[string]interface{}{"cid": characterID, "posX": safeX, "posY": safeY}
	h.sceneManager.BroadcastToScene(ctx.Connection.GetChannelID(), currentRoomID, ctx.ConnID, "onCharTeleport", posUpdate)

	h.logger.Info("Teleport to safe zone",
		zap.Uint32("conn_id", ctx.ConnID),
		zap.Int("room_id", currentRoomID),
		zap.Int("x", safeX),
		zap.Int("y", safeY))

	return map[string]interface{}{
		"success":    true,
		"mapId":      currentRoomID,
		"posX":       safeX,
		"posY":       safeY,
		"sceneReady": true,
	}, nil
}

func (h *Handler) CheckNetDelay(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return time.Now().UnixMilli(), nil
}

func (h *Handler) checkGroupMovementRestriction(ctx context.Context, characterID int64) error {
	if h.groupService == nil {
		return nil
	}

	inGroup, err := h.groupService.IsInGroup(ctx, characterID)
	if err != nil {
		h.logger.Warn("Failed to check group membership",
			zap.Int64("character_id", characterID),
			zap.Error(err))
		return nil
	}

	if !inGroup {
		return nil
	}

	isLeader, err := h.groupService.IsGroupLeader(ctx, characterID)
	if err != nil {
		h.logger.Warn("Failed to check group leader status",
			zap.Int64("character_id", characterID),
			zap.Error(err))
		return nil
	}

	if isLeader {
		return nil
	}

	isAFK, err := h.groupService.IsMemberAFK(ctx, characterID)
	if err != nil {
		h.logger.Warn("Failed to check member AFK status",
			zap.Int64("character_id", characterID),
			zap.Error(err))
		return nil
	}

	if isAFK {
		return nil
	}

	if h.partFromFarLeader(ctx, characterID) {
		return nil
	}

	return errors.New("player is in group and must follow leader")
}

func (h *Handler) FightOver(characterID int64) {
	h.groupTransportDeps().CatchUpLater(characterID)
}

func (h *Handler) partFromFarLeader(ctx context.Context, characterID int64) bool {
	if h.lookupConnFn == nil || h.groupStateRefresher == nil {
		return false
	}
	groupInfo, err := h.groupService.GetGroupByMember(ctx, characterID)
	if err != nil || groupInfo == nil {
		return false
	}
	leader := h.lookupConnFn(strconv.FormatInt(groupInfo.LeaderID, 10))
	member := h.lookupConnFn(strconv.FormatInt(characterID, 10))
	if !rtmputils.StandApart(leader, member) {
		return false
	}
	if !member.IsInBattle() {
		member.SetLeftBehind(0)
	}
	h.groupStateRefresher(ctx, groupInfo.ID)
	away, err := h.groupService.IsMemberAFK(ctx, characterID)
	return err == nil && away
}

func (h *Handler) attachGroupMovementState(ctx context.Context, characterID int64, payload map[string]interface{}) {
	if h.groupService == nil || payload == nil {
		return
	}

	groupInfo, err := h.groupService.GetGroupByMember(ctx, characterID)
	if err != nil || groupInfo == nil || groupInfo.LeaderID != characterID || len(groupInfo.Members) == 0 {
		return
	}

	payload["mList"] = buildGroupMovementList(groupInfo)
	payload["away"] = awayMembers(groupInfo)
}

func (h *Handler) syncGroupMemberPositions(ctx context.Context, leaderID int64, pos character.Position) {
	if h.groupService == nil || h.charService == nil {
		return
	}

	groupInfo, err := h.groupService.GetGroupByMember(ctx, leaderID)
	if err != nil || groupInfo == nil || groupInfo.LeaderID != leaderID {
		return
	}

	for _, member := range groupInfo.Members {
		if member.CharID == leaderID || member.AFK {
			continue
		}
		char, charErr := h.charService.GetByID(ctx, member.CharID)
		if charErr != nil || char == nil || char.MapID != pos.MapID {
			continue
		}
		if err := h.charService.UpdatePosition(ctx, member.CharID, pos); err != nil {
			h.logger.Warn("Failed to sync group member position",
				zap.Int64("leader_id", leaderID),
				zap.Int64("member_id", member.CharID),
				zap.Error(err))
		}
	}
}

func awayMembers(groupInfo *domaingroup.Group) []interface{} {
	away := make([]interface{}, 0, len(groupInfo.Members))
	for _, member := range groupInfo.Members {
		if member.AFK {
			away = append(away, member.CharID)
		}
	}
	return away
}

func buildGroupMovementList(groupInfo *domaingroup.Group) map[string]interface{} {
	if groupInfo == nil || len(groupInfo.Members) == 0 {
		return nil
	}

	head := map[string]interface{}{"obj": groupInfo.Members[0].CharID}
	current := head
	for _, member := range groupInfo.Members[1:] {
		next := map[string]interface{}{"obj": member.CharID}
		current["next"] = next
		current = next
	}

	return map[string]interface{}{
		"head": head,
		"len":  len(groupInfo.Members),
	}
}

func (h *Handler) sendInitialCharacterAttributes(ctx *rtmp.RPCContext, characterID int64) error {
	attrs, err := h.getViewPropsWithEquipment(ctx, characterID)
	if err != nil {
		h.logger.Warn("Failed to get character attributes",
			zap.Int64("character_id", characterID),
			zap.Uint32("conn_id", ctx.ConnID),
			zap.Error(err))
		return err
	}

	if len(attrs) == 0 {
		h.logger.Warn("Character attributes are empty",
			zap.Int64("character_id", characterID),
			zap.Uint32("conn_id", ctx.ConnID))
		return errors.New("empty character attributes")
	}

	if err := ctx.Connection.SendCallback("onInitViewProp", attrs); err != nil {
		h.logger.Error("Failed to send onInitViewProp callback",
			zap.Int64("character_id", characterID),
			zap.Uint32("conn_id", ctx.ConnID),
			zap.Error(err))
		return err
	}

	h.logger.Debug("Initial character attributes sent successfully",
		zap.Int64("character_id", characterID),
		zap.Uint32("conn_id", ctx.ConnID),
		zap.Int("attribute_count", len(attrs)))

	return nil
}
