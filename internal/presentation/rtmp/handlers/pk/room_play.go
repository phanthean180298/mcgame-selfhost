// Open-sourced by BaoLT

// Inside a PVP room: invitations, leaving, limits, ready state, matching and the result of a fight.
package pk

import (
	"context"
	"strconv"

	"mcgame-server/internal/application/pvproom"
	combatdomain "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

type roomInvite struct {
	roomID, charID int64
}

func (h *Handler) QuickInvite(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	member, err := h.visitor(ctx)
	if err != nil {
		return nil, err
	}
	room, ok := h.lobby.RoomOf(member.ID)
	if !ok || room.Leader() != member.ID {
		return h.refuseRoom(ctx, pvproom.ErrLeader)
	}
	h.visitors.Range(func(key, _ any) bool {
		id := key.(int64)
		if _, busy := h.lobby.RoomOf(id); !busy {
			h.invites.Store(roomInvite{int64(room.ID), id}, member.ID)
			h.push(id, "inviteByLeader", map[string]interface{}{"cid": member.ID, "index": room.ID, "name": member.Name})
		}
		return true
	})
	return nil, nil
}

func (h *Handler) SureInvite(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	member, err := h.visitor(ctx)
	if err != nil {
		return nil, err
	}
	roomID := roomNumber(args, 1)
	leader, ok := h.invites.LoadAndDelete(roomInvite{int64(roomID), member.ID})
	if !ok {
		return h.refuseRoom(ctx, pvproom.ErrNoRoom)
	}
	if roomNumber(args, 2) != 1 {
		h.push(leader.(int64), "onSystemSay", "Lời mời bị từ chối %>_<%")
		return nil, nil
	}
	room, err := h.enter(ctx, roomID, "", true)
	if err == nil && room != nil {
		_ = ctx.Connection.SendCallback("onEnterPVPRoom", room)
	}
	return nil, err
}

func (h *Handler) LeftPVPGroup(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	member, err := h.visitor(ctx)
	if err != nil {
		return nil, err
	}
	if room, ok := h.lobby.RoomOf(member.ID); ok && (room.Queued || room.Fighting) {
		return h.refuseRoom(ctx, pvproom.ErrQueued)
	}
	if room, ok := h.lobby.Leave(member.ID); ok {
		h.pushAfterLeave(room)
	}
	return h.roomList(), nil
}

func (h *Handler) LeavePVPRoom(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	member, err := h.visitor(ctx)
	if err != nil {
		return nil, err
	}
	if room, ok := h.lobby.Leave(member.ID); ok {
		h.pushAfterLeave(room)
	}
	h.visitors.Delete(member.ID)
	return nil, nil
}

func (h *Handler) PVPKickByLeader(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	member, err := h.visitor(ctx)
	if err != nil {
		return nil, err
	}
	target := int64(roomNumber(args, 0))
	room, err := h.lobby.Kick(member.ID, target)
	if err != nil {
		return h.refuseRoom(ctx, err)
	}
	h.push(target, "onPVPKickByLeader", h.roomList())
	h.pushAfterLeave(room)
	return nil, nil
}

func (h *Handler) UpdatePVPGroupLimit(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	member, err := h.visitor(ctx)
	if err != nil {
		return nil, err
	}
	room, err := h.lobby.SetLimit(member.ID, roomNumber(args, 0), roomNumber(args, 1))
	if err != nil {
		return h.refuseRoom(ctx, err)
	}
	h.pushLobby("onUpdatePVPGroupLimit", room.ID, map[string]interface{}{"min": room.Min, "max": room.Max})
	return nil, nil
}

func (h *Handler) UpdatePVPGroupPass(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	member, err := h.visitor(ctx)
	if err != nil {
		return nil, err
	}
	password := ""
	if len(args) > 0 {
		password, _ = args[0].(string)
	}
	room, err := h.lobby.SetPassword(member.ID, password)
	if err != nil {
		return h.refuseRoom(ctx, err)
	}
	h.pushLobby("onAddRoomMember", roomDTO(room))
	return nil, nil
}

func (h *Handler) ReadyOrStartPVP(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	member, err := h.visitor(ctx)
	if err != nil {
		return nil, err
	}
	room, ok := h.lobby.RoomOf(member.ID)
	if !ok {
		return h.refuseRoom(ctx, pvproom.ErrNoRoom)
	}
	if room.Leader() != member.ID {
		changed, index, err := h.lobby.ToggleReady(member.ID)
		if err != nil {
			return h.refuseRoom(ctx, err)
		}
		state := map[string]interface{}{"cid": member.ID, "index": index, "state": changed.Members[index-1].Ready}
		h.pushRoom(changed, "onReadyOrCancel", state)
		return nil, nil
	}
	room, match, err := h.lobby.ToggleQueue(member.ID)
	if err != nil {
		return h.refuseRoom(ctx, err)
	}
	if match != nil {
		h.startMatch(*match)
		return nil, nil
	}
	state := queueStopped
	if room.Queued {
		state = queueWaiting
	}
	h.pushRoom(room, "onPushPVPQueue", state)
	return nil, nil
}

func (h *Handler) pushRoom(room pvproom.Room, method string, args ...interface{}) {
	for _, id := range room.IDs() {
		h.push(id, method, args...)
	}
}

func (h *Handler) startMatch(match pvproom.Match) {
	battle, err := h.combatService.StartTeamPVPBattle(context.Background(), match.Left.IDs(), match.Right.IDs(), 0, 0)
	if err != nil {
		h.logger.Warn("PVP room match not started", zap.Int("left", match.Left.ID), zap.Int("right", match.Right.ID), zap.Error(err))
		h.lobby.Release(match.Left.ID, match.Right.ID)
		for _, room := range []pvproom.Room{match.Left, match.Right} {
			h.pushRoom(room, "onPushPVPQueue", queueStopped)
			h.pushRoom(room, "onSystemSay", "Ghép trận chưa thành công, hãy thử lại")
		}
		return
	}
	battle.OnEnded = func(winner combatdomain.Side) {
		h.finishMatch(match, winner == combatdomain.SidePlayer)
	}
	cList := battle.ToDTO()["cList"]
	for i, room := range []pvproom.Room{match.Left, match.Right} {
		for _, id := range room.IDs() {
			conn := h.rtmpServer.GetConnectionByCharacterID(strconv.FormatInt(id, 10))
			h.dispatchPVPBattleStart(conn, battle, cList, id, i == 1)
		}
	}
}

func (h *Handler) finishMatch(match pvproom.Match, leftWon bool) {
	for _, score := range h.lobby.Finish(match, leftWon) {
		h.tally.Count(score.CharacterID, "duel", 0, 1)
		if score.Won {
			h.tally.Count(score.CharacterID, "duel_win", 0, 1)
		}
		h.push(score.CharacterID, "onRefreshPVPPoint", map[string]interface{}{
			"score": score.After, "oldScore": score.Before, "isWinner": score.Won,
		})
		h.push(score.CharacterID, "onRefreshPVPListRank", score.Rank-1)
		h.push(score.CharacterID, "onPushPVPQueue", queueStopped)
	}
}
