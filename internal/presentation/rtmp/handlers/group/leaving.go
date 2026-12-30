// Leaving a plain group in every way: by the button, by a teleport of one's own, by the connection or by another channel.
// When the leader goes, those who stay hear who leads now, with the full state, because the new leader may have stepped aside before.
// A change of the channel ends the membership of recruiting rooms too (decision of Phan, 30 Dec 2026).
package group

import (
	"context"

	domaingroup "mcgame-server/internal/domain/group"
)

func copyOfGroup(g *domaingroup.Group) *domaingroup.Group {
	if g == nil {
		return nil
	}
	copied := *g
	copied.Members = append([]domaingroup.Member(nil), g.Members...)
	return &copied
}

func wasAway(g *domaingroup.Group, charID int64) bool {
	for _, member := range g.Members {
		if member.CharID == charID {
			return member.AFK
		}
	}
	return false
}

func (h *Handler) nameOf(ctx context.Context, charID int64) string {
	if h.charService == nil {
		return ""
	}
	char, err := h.charService.GetByID(ctx, charID)
	if err != nil || char == nil {
		return ""
	}
	return char.Name
}

func (h *Handler) leavePlainGroup(ctx context.Context, charID int64, stillHere bool) (*domaingroup.Group, error) {
	found, _ := h.groupService.GetGroupByMember(ctx, charID)
	before := copyOfGroup(found)
	name := h.nameOf(ctx, charID)
	g, oldGroup, err := h.groupService.Leave(ctx, charID)
	if err != nil {
		return nil, err
	}
	recipients := groupMemberIDsExcept(before, charID)
	if stillHere {
		recipients = append(recipients, charID)
	}
	if g == nil {
		h.broadcastGroupDismissToRecipients(ctx, oldGroup, recipients)
		return nil, nil
	}
	h.broadcastGroupLeaveToRecipients(ctx, g, charID, name, recipients)
	if before != nil && before.LeaderID != g.LeaderID {
		h.tellNewLeader(ctx, before, g, name)
	}
	return g, nil
}

func (h *Handler) tellNewLeader(ctx context.Context, before, g *domaingroup.Group, oldName string) {
	h.broadcastGroupJoined(ctx, g)
	h.broadcastGroupGiveLeader(ctx, g, before.LeaderID, oldName, g.LeaderID, h.nameOf(ctx, g.LeaderID), wasAway(before, g.LeaderID))
}

func (h *Handler) LeaveGroupForChannelChange(ctx context.Context, charID int64) error {
	if h == nil || h.groupService == nil || charID <= 0 {
		return nil
	}
	found, err := h.groupService.GetGroupByMember(ctx, charID)
	if err != nil || found == nil {
		return err
	}
	if !found.RoomOpen {
		_, err = h.leavePlainGroup(ctx, charID, true)
		return err
	}
	before := copyOfGroup(found)
	name := h.nameOf(ctx, charID)
	if err := h.handleRoomDisconnect(ctx, before, charID, name); err != nil {
		return err
	}
	_ = h.sendCallbackToCharacter(charID, "onMemberLeave", map[string]interface{}{"cid": charID, "name": name})
	left, _ := h.groupService.GetByID(ctx, before.ID)
	if left == nil {
		h.broadcastGroupDismissToRecipients(ctx, before, []int64{charID})
		return nil
	}
	h.broadcastGroupLeaveToRecipients(ctx, left, charID, name, []int64{charID})
	return nil
}
