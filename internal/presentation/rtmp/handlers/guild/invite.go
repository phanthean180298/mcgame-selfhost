// Guild invitations. The invitation is remembered here, so the answer cannot name another guild or inviter.
// Accepting files the usual application and approves it with the inviter's own rights.
// An inviter without that right leaves the application waiting for an officer.
package guild

import (
	"errors"
	"fmt"
	"time"

	appguild "mcgame-server/internal/application/guild"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	inviteMinLevel = 30
	inviteLifetime = 2 * time.Minute
)

type guildInvite struct {
	guildID   int64
	inviterID int64
	expires   time.Time
}

func (h *Handler) InviteToMyGuild(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	args = trimResponderArg(args)
	inviterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	targetID, err := parseInt64Arg(args[0])
	if err != nil || targetID == inviterID {
		return nil, pkgerrors.ErrInvalidArgs
	}
	refuse := func(text string) (interface{}, error) {
		_ = ctx.Connection.SendCallback("onSystemMidMsgOrNote", text)
		return nil, nil
	}
	own, err := h.guildService.GetGuildByMember(ctx.Context, inviterID)
	if err != nil || own == nil {
		return refuse("Bạn không thuộc bang hội nào, không thể mời người khác.")
	}
	target, err := h.charService.GetByID(ctx.Context, targetID)
	if err != nil || target == nil {
		return refuse("Không tìm thấy người chơi này.")
	}
	if target.Level < inviteMinLevel {
		return refuse("Cấp 30 trở lên mới có thể được mời vào bang")
	}
	if theirs, err := h.guildService.GetGuildByMember(ctx.Context, targetID); err == nil && theirs != nil {
		return refuse("Người chơi này đã có bang hội.")
	}
	inviter, err := h.charService.GetByID(ctx.Context, inviterID)
	if err != nil {
		return nil, err
	}
	h.inviteMu.Lock()
	now := time.Now()
	for id, invite := range h.invites {
		if now.After(invite.expires) {
			delete(h.invites, id)
		}
	}
	h.invites[targetID] = guildInvite{guildID: own.ID, inviterID: inviterID, expires: now.Add(inviteLifetime)}
	h.inviteMu.Unlock()
	h.sendToCharacter(targetID, "onInviteToGuild", map[string]interface{}{
		"gid":        own.ID,
		"inviteInfo": fmt.Sprintf("%s mời bạn gia nhập bang hội %s, bạn có đồng ý không?", inviter.Name, own.Name),
	})
	return nil, nil
}

func (h *Handler) takeInvite(targetID int64) (guildInvite, bool) {
	h.inviteMu.Lock()
	defer h.inviteMu.Unlock()
	invite, ok := h.invites[targetID]
	delete(h.invites, targetID)
	return invite, ok && time.Now().Before(invite.expires)
}

func (h *Handler) InviteReturned(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	args = trimResponderArg(args)
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	answer, _ := args[0].(map[string]interface{})
	agree, err := parseInt64Arg(answer["agree"])
	if err != nil {
		return nil, pkgerrors.ErrInvalidArgs
	}
	invite, ok := h.takeInvite(characterID)
	if !ok {
		_ = ctx.Connection.SendCallback("onSystemMidMsgOrNote", "Lời mời đã hết hạn.")
		return nil, nil
	}
	if agree != 1 {
		h.sendToCharacter(invite.inviterID, "onSystemMidMsgOrNote", "Lời mời vào bang đã bị từ chối.")
		return nil, nil
	}
	application, err := h.guildService.ApplyToGuild(ctx.Context, invite.guildID, characterID)
	if err != nil {
		return nil, guildError(err)
	}
	if _, err := h.approve(ctx.Context, application.ID, invite.inviterID); err != nil {
		if !errors.Is(err, appguild.ErrNotGuildLeader) {
			return nil, guildError(err)
		}
		response := h.applicationDTO(application)
		_ = ctx.Connection.SendCallback("onAddGuildMember", response)
		if guildItem, guildErr := h.guildService.GetGuildForClient(ctx.Context, invite.guildID); guildErr == nil {
			h.broadcastGuild(guildItem, "onAddGuildMember", response)
		}
	}
	return nil, nil
}
