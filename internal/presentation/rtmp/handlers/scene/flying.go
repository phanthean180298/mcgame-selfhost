// Flying. Who is in the air is kept with the connection, so people who come later see it too, and it ends
// on a map that cannot be flown over. The first one of a group takes the group along; the others cannot
// start or land by themselves, as in the original. Every picture of a player that any handler sends asks here
// whether the player flies, so a teleport or a gate cannot forget it.
package scene

import (
	"context"
	"strconv"

	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	minimumFlyingLevel  = 50
	flyingEquipSlot     = 13
	flyingEquipPosition = 14
	noteNeedsFlyer      = "Cần trang bị phi hành và đạt cấp 50 mới có thể bay"
	noteNoFlying        = "Bản đồ này không thể bay."
	noteFollowsLeader   = "Đã ở trong nhóm thì cần nghe lời nhóm trưởng!"
)

func (h *Handler) isFlyable(mapID int) bool {
	if h.gameData == nil {
		return false
	}
	place := h.gameData.GetMap(mapID)
	return place != nil && place.Flyable == 1
}

func (h *Handler) isInTheAir(characterID int64) bool {
	if h.lookupConnFn == nil {
		return false
	}
	conn := h.lookupConnFn(strconv.FormatInt(characterID, 10))
	if conn == nil || !conn.IsFlying() {
		return false
	}
	mapID, _ := conn.GetSceneInfo()
	return h.isFlyable(mapID)
}

func (h *Handler) landOutsideTheSky(conn *rtmp.Connection, mapID int) {
	if conn.IsFlying() && !h.isFlyable(mapID) {
		conn.SetFlying(false)
	}
}

func (h *Handler) validateBeginFlying(ctx context.Context, characterID int64) error {
	char, err := h.charService.GetByID(ctx, characterID)
	if err != nil {
		return err
	}

	if char.Level < minimumFlyingLevel {
		return pkgerrors.ErrInsufficientLevel
	}

	if h.itemService == nil {
		return pkgerrors.ErrCannotEquip
	}

	equippedItems, err := h.itemService.GetEquipment(ctx, characterID)
	if err != nil {
		return err
	}

	for _, equippedItem := range equippedItems {
		if equippedItem == nil || equippedItem.SlotType != domainitem.SlotTypeEquipped {
			continue
		}
		if equippedItem.SlotIndex == flyingEquipSlot {
			return nil
		}
		if tpl := h.itemService.GetEquipmentTemplate(equippedItem.TemplateID); tpl != nil && int(tpl.Position) == flyingEquipPosition {
			return nil
		}
	}

	return pkgerrors.ErrItemNotFound
}

func (h *Handler) BeginFlying(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}
	mapID, _ := ctx.Connection.GetSceneInfo()
	if !h.isFlyable(mapID) {
		return nil, ctx.Connection.SendCallback("onMidNote", noteNoFlying)
	}
	if h.checkGroupMovementRestriction(ctx.Context, characterID) != nil {
		return nil, ctx.Connection.SendCallback("onMidNote", noteFollowsLeader)
	}
	if err := h.validateBeginFlying(ctx.Context, characterID); err != nil {
		if pkgerrors.Is(err, pkgerrors.ErrInsufficientLevel) || pkgerrors.Is(err, pkgerrors.ErrItemNotFound) || pkgerrors.Is(err, pkgerrors.ErrCannotEquip) {
			return nil, ctx.Connection.SendCallback("onMidNote", noteNeedsFlyer)
		}
		return rtmp.ErrorToResponse(err), nil
	}
	h.fly(ctx, characterID, mapID, true)
	return nil, nil
}

func (h *Handler) StopFlying(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}
	if h.checkGroupMovementRestriction(ctx.Context, characterID) != nil {
		return nil, ctx.Connection.SendCallback("onMidNote", noteFollowsLeader)
	}
	mapID, _ := ctx.Connection.GetSceneInfo()
	h.fly(ctx, characterID, mapID, false)
	return nil, nil
}

func (h *Handler) fly(ctx *rtmp.RPCContext, characterID int64, mapID int, up bool) {
	callback := "onStopFlying"
	if up {
		callback = "onBeginFlying"
	}
	ctx.Connection.SetFlying(up)
	h.tellFlight(ctx.Connection, mapID, characterID, callback)
	for _, member := range h.followersOf(ctx.Context, characterID) {
		conn := h.lookupConnFn(strconv.FormatInt(member, 10))
		if conn == nil || conn.IsFlying() == up || conn.GetChannelID() != ctx.Connection.GetChannelID() {
			continue
		}
		if place, _ := conn.GetSceneInfo(); place != mapID {
			continue
		}
		conn.SetFlying(up)
		h.tellFlight(conn, mapID, member, callback)
	}
}

func (h *Handler) tellFlight(conn *rtmp.Connection, mapID int, characterID int64, callback string) {
	data := map[string]interface{}{"id": characterID}
	if err := conn.SendCallback(callback, data); err != nil {
		h.logger.Warn("flight not told", zap.Int64("character_id", characterID), zap.Error(err))
	}
	if mapID > 0 && h.sceneManager != nil {
		h.sceneManager.BroadcastToScene(conn.GetChannelID(), mapID, conn.ID, callback, data)
	}
}

func (h *Handler) followersOf(ctx context.Context, leaderID int64) []int64 {
	if h.groupService == nil || h.lookupConnFn == nil {
		return nil
	}
	if leads, err := h.groupService.IsGroupLeader(ctx, leaderID); err != nil || !leads {
		return nil
	}
	group, err := h.groupService.GetGroupByMember(ctx, leaderID)
	if err != nil || group == nil {
		return nil
	}
	followers := make([]int64, 0, len(group.Members))
	for _, member := range group.Members {
		if away, err := h.groupService.IsMemberAFK(ctx, member.CharID); member.CharID != leaderID && err == nil && !away {
			followers = append(followers, member.CharID)
		}
	}
	return followers
}
