// Open-sourced by BaoLT

// Rooms of the "Chiến Trường Dũng Sĩ". Every change is pushed to the people in the lobby, which are the
// players who opened the room list and have not left it. Players who went offline are taken out of their
// room before any request is handled. After a fight the room stays together and the leader queues again.
package pk

import (
	"errors"
	"fmt"
	"strconv"

	"mcgame-server/internal/application/pvproom"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	queueStopped = 1
	queueWaiting = 2
)

func (h *Handler) registerRooms(dispatcher *rtmp.RPCDispatcher) {
	dispatcher.Register("initPVPRoom", h.InitPVPRoom)
	dispatcher.Register("getLastPVPRank", h.GetLastPVPRank)
	dispatcher.Register("createPVPRoom", h.CreatePVPRoom)
	dispatcher.Register("addPVPGroup", h.AddPVPGroup)
	dispatcher.Register("quickEnterRoom", h.QuickEnterRoom)
	dispatcher.Register("sureInvite", h.SureInvite)
	dispatcher.Register("quickInvite", h.QuickInvite)
	dispatcher.Register("leftPVPGroup", h.LeftPVPGroup)
	dispatcher.Register("leavePVPRoom", h.LeavePVPRoom)
	dispatcher.Register("PVPKickByLeader", h.PVPKickByLeader)
	dispatcher.Register("updatePVPGroupLimit", h.UpdatePVPGroupLimit)
	dispatcher.Register("updatePVPGroupPass", h.UpdatePVPGroupPass)
	dispatcher.Register("readyOrStartPVP", h.ReadyOrStartPVP)
}

func roomDTO(room pvproom.Room) map[string]interface{} {
	members := map[string]interface{}{}
	for i, member := range room.Members {
		if member == nil {
			continue
		}
		members[strconv.Itoa(i+1)] = map[string]interface{}{
			"cid": member.ID, "name": member.Name, "level": member.Level, "state": member.Ready,
		}
	}
	return map[string]interface{}{
		"id": room.ID, "leaderId": room.Leader(), "pass": room.Password, "memberList": members,
		"limit": map[string]interface{}{"lev": map[string]interface{}{"min": room.Min, "max": room.Max}},
	}
}

func (h *Handler) roomList() map[string]interface{} {
	list := map[string]interface{}{}
	for _, room := range h.lobby.Rooms() {
		list[strconv.Itoa(room.ID)] = roomDTO(room)
	}
	return list
}

func (h *Handler) push(charID int64, method string, args ...interface{}) {
	if conn := h.rtmpServer.GetConnectionByCharacterID(strconv.FormatInt(charID, 10)); conn != nil {
		_ = conn.SendCallback(method, args...)
	}
}

func (h *Handler) pushLobby(method string, args ...interface{}) {
	h.visitors.Range(func(key, _ any) bool {
		h.push(key.(int64), method, args...)
		return true
	})
}

func (h *Handler) pushAfterLeave(room pvproom.Room) {
	if len(room.IDs()) == 0 {
		h.pushLobby("onDelGroupMember", nil, room.ID)
		return
	}
	h.pushLobby("onDelGroupMember", roomDTO(room), room.ID)
}

func (h *Handler) dropOffline() {
	online := func(id int64) bool {
		return h.rtmpServer.GetConnectionByCharacterID(strconv.FormatInt(id, 10)) != nil
	}
	h.visitors.Range(func(key, _ any) bool {
		if !online(key.(int64)) {
			h.visitors.Delete(key)
		}
		return true
	})
	for _, room := range h.lobby.Rooms() {
		for _, id := range room.IDs() {
			if online(id) {
				continue
			}
			if left, ok := h.lobby.Leave(id); ok {
				h.pushAfterLeave(left)
			}
		}
	}
}

func (h *Handler) visitor(ctx *rtmp.RPCContext) (pvproom.Member, error) {
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil || ctx.Connection == nil || h.charService == nil {
		return pvproom.Member{}, pkgerrors.ErrUnauthorized
	}
	character, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil {
		return pvproom.Member{}, fmt.Errorf("load room player: %w", err)
	}
	h.dropOffline()
	h.visitors.Store(characterID, true)
	return pvproom.Member{ID: characterID, Name: character.Name, Level: character.Level}, nil
}

func (h *Handler) refuseRoom(ctx *rtmp.RPCContext, err error) (interface{}, error) {
	messages := map[error]string{
		pvproom.ErrLevel:    "Cấp độ không phù hợp yêu cầu, không thể gia nhập",
		pvproom.ErrPassword: "Sai mật mã",
		pvproom.ErrFull:     "Phòng đã đủ người",
		pvproom.ErrNoRoom:   "Phòng không tồn tại",
		pvproom.ErrInRoom:   "Bạn đang ở trong một phòng khác",
		pvproom.ErrLeader:   "Chỉ chủ phòng mới thực hiện được",
		pvproom.ErrQueued:   "Phòng đang sắp xếp thi đấu",
		pvproom.ErrNotReady: "Chưa chuẩn bị, không thể thi đấu!",
	}
	message := "Thao tác chưa thành công, hãy thử lại"
	for known, text := range messages {
		if errors.Is(err, known) {
			message = text
		}
	}
	h.logger.Warn("PVP room request refused", zap.String("character_id", ctx.CharacterID), zap.Error(err))
	_ = ctx.Connection.SendCallback("onSystemSay", message)
	return nil, nil
}

func (h *Handler) InitPVPRoom(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if _, err := h.visitor(ctx); err != nil {
		return nil, err
	}
	return h.roomList(), nil
}

func (h *Handler) GetLastPVPRank(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return map[string]interface{}{}, nil
}

func (h *Handler) CreatePVPRoom(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	member, err := h.visitor(ctx)
	if err != nil {
		return nil, err
	}
	room, err := h.lobby.Create(member)
	if err != nil {
		return h.refuseRoom(ctx, err)
	}
	h.pushLobby("onCreatePVPRoom", roomDTO(room))
	return roomDTO(room), nil
}

func roomNumber(args []interface{}, index int) int {
	if index >= len(args) {
		return 0
	}
	number, _ := args[index].(float64)
	return int(number)
}

func roomPassword(args []interface{}, index int) string {
	if index >= len(args) || args[index] == nil {
		return ""
	}
	return strconv.Itoa(roomNumber(args, index))
}

func (h *Handler) enter(ctx *rtmp.RPCContext, roomID int, password string, invited bool) (interface{}, error) {
	member, err := h.visitor(ctx)
	if err != nil {
		return nil, err
	}
	room, err := h.lobby.Join(roomID, password, invited, member)
	if err != nil {
		return h.refuseRoom(ctx, err)
	}
	h.pushLobby("onAddRoomMember", roomDTO(room))
	return roomDTO(room), nil
}

func (h *Handler) AddPVPGroup(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return h.enter(ctx, roomNumber(args, 0), roomPassword(args, 2), false)
}

func (h *Handler) QuickEnterRoom(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	room, err := h.enter(ctx, roomNumber(args, 0), roomPassword(args, 1), false)
	if err == nil && room != nil {
		_ = ctx.Connection.SendCallback("onEnterPVPRoom", room)
	}
	return nil, err
}
