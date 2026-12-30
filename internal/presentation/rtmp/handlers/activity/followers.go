// Open-sourced by BaoLT

// A member who follows the leader cannot press a person or a gate (NPCVIEW_S[0] of the original client), so the
// leader leads the whole group into a place. Each member goes through the same entry check as the leader. Who is
// refused, is in a fight or stands elsewhere stays, steps aside and can move again (see SettleLater).
// Events that use up a chance of the player or are played one against another are not entered this way: there each
// member presses the person himself, after stepping aside.
package activity

import (
	"context"
	"strings"

	domainchar "mcgame-server/internal/domain/character"
	domaingroup "mcgame-server/internal/domain/group"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

type followers struct {
	leaderID int64
	here     []int64
	kept     []int64
}

func pickFollowers(group *domaingroup.Group, leaderID int64, isFree func(id int64) bool) followers {
	found := followers{leaderID: leaderID}
	if group == nil || group.LeaderID != leaderID {
		return found
	}
	for _, member := range group.Members {
		switch {
		case member.CharID == leaderID || member.AFK:
		case isFree(member.CharID):
			found.here = append(found.here, member.CharID)
		default:
			found.kept = append(found.kept, member.CharID)
		}
	}
	return found
}

func (h *Handler) followersOf(ctx *rtmp.RPCContext, leaderID int64) followers {
	if h.eventTeams == nil || h.rtmpServer == nil || ctx.Connection == nil {
		return followers{leaderID: leaderID}
	}
	group, err := h.eventTeams.GetGroupByMember(ctx.Context, leaderID)
	if err != nil {
		return followers{leaderID: leaderID}
	}
	from, _ := ctx.Connection.GetSceneInfo()
	return pickFollowers(group, leaderID, func(id int64) bool {
		caller := h.callerOf(id)
		if caller == nil || caller.Connection.IsInBattle() || caller.Connection.GetChannelID() != ctx.Connection.GetChannelID() {
			return false
		}
		mapID, _ := caller.Connection.GetSceneInfo()
		return mapID == from
	})
}

func (h *Handler) bring(ctx *rtmp.RPCContext, team followers, enter func(caller *rtmp.RPCContext, member *domainchar.Character) error, refuse func(caller *rtmp.RPCContext, err error)) {
	kept := team.kept
	for _, id := range team.here {
		caller := h.callerOf(id)
		member, err := h.characterRepo.FindByID(ctx.Context, id)
		if err != nil || caller == nil {
			h.logger.Warn("member not brought along", zap.Int64("character_id", id), zap.Error(err))
			kept = append(kept, id)
			continue
		}
		if err := enter(caller, member); err != nil {
			refuse(caller, err)
			kept = append(kept, id)
		}
	}
	if len(kept) > 0 {
		h.tellWhoStayed(ctx, kept)
	}
}

func (h *Handler) tellWhoStayed(ctx *rtmp.RPCContext, kept []int64) {
	names := make([]string, 0, len(kept))
	for _, id := range kept {
		if member, err := h.characterRepo.FindByID(context.Background(), id); err == nil {
			names = append(names, member.Name)
		}
	}
	if len(names) > 0 {
		_ = ctx.Connection.SendCallback("onSystemSay", strings.Join(names, ", ")+" chưa vào cùng được, tạm rời nhóm.")
	}
}
