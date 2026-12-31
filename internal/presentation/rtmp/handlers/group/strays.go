// Members who do not stand where the leader stands. Only the leader walks, so a member on another map or channel
// could neither follow nor walk alone. Such a member steps aside, as with "Tạm rời", and comes back in the usual ways.
// A member in a fight who will follow after it is no stray.
package group

import (
	"context"

	domaingroup "mcgame-server/internal/domain/group"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"

	"go.uber.org/zap"
)

const noteStray = "Nhóm trưởng đang ở nơi khác, bạn tạm rời nhóm."

func (h *Handler) partStrays(ctx context.Context, g *domaingroup.Group) *domaingroup.Group {
	if g == nil || h.lookupConnFn == nil {
		return g
	}
	leader := h.lookupConnection(g.LeaderID)
	members := append([]domaingroup.Member(nil), g.Members...)
	for _, member := range members {
		if member.CharID == g.LeaderID || member.AFK {
			continue
		}
		conn := h.lookupConnection(member.CharID)
		if !rtmputils.StandApart(leader, conn) || rtmputils.WillCatchUp(leader, conn) {
			continue
		}
		updated, err := h.groupService.SetAFK(ctx, member.CharID, true)
		if err != nil {
			h.logger.Warn("stray could not step aside", zap.Int64("character_id", member.CharID), zap.Error(err))
			continue
		}
		g = updated
		_ = h.sendCallback(conn, "onMidNote", noteStray)
	}
	return g
}
