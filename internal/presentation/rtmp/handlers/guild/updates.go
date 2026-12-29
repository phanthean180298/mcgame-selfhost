// Open-sourced by BaoLT

package guild

import (
	"strconv"

	appguild "mcgame-server/internal/application/guild"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"
)

func (h *Handler) UpdateGuildMember(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	args = trimResponderArg(args)
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}

	request, ok := args[0].(map[string]interface{})
	if !ok {
		return nil, pkgerrors.ErrInvalidInput
	}

	memberID, err := parseInt64Arg(request["tableId"])
	if err != nil {
		return nil, err
	}
	newRank, err := parseIntArg(request["newData"])
	if err != nil {
		return nil, err
	}

	member, err := h.guildService.GetMemberByID(ctx.Context, memberID)
	if err != nil {
		return nil, guildError(err)
	}
	if member == nil {
		// guildItem, _, guildErr := h.guildService.GetGuildByMemberForClient(ctx.Context, characterID)
		// if guildErr != nil {
		// 	return nil, guildError(guildErr)
		// }
		// if guildItem != nil {
		// 	for _, candidate := range guildItem.Members {
		// 		if candidate != nil && candidate.CharacterID == memberID {
		// 			member = candidate
		// 			memberID = candidate.ID
		// 			break
		// 		}
		// 	}
		// }
		_ = ctx.Connection.SendCallback("a", msgGuildMemberNotFound)
		return nil, nil
	}

	if err := h.guildService.PromoteMember(ctx.Context, member.GuildID, characterID, member.CharacterID, newRank); err != nil {
		return nil, guildError(err)
	}

	payload := map[string]interface{}{
		"tableId":    memberID,
		"updateType": "rank",
		"newData":    newRank,
	}

	guildItem, guildErr := h.guildService.GetGuildForClient(ctx.Context, member.GuildID)
	if guildErr == nil {
		h.broadcastGuild(guildItem, "onUpdateGuildMember", payload)
	}

	return payload, nil
}

func (h *Handler) UpdateGuildRank(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	args = trimResponderArg(args)
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}

	rankDataMap, ok := args[0].(map[string]interface{})
	if !ok {
		return nil, pkgerrors.ErrInvalidInput
	}

	guildItem, _, err := h.guildService.GetGuildByMemberForClient(ctx.Context, characterID)
	if err != nil {
		return nil, guildError(err)
	}
	if guildItem == nil {
		return nil, pkgerrors.ErrNotFound
	}

	settings := appguild.DefaultRankSettings()
	for _, setting := range settings {
		rankValue, ok := setting["rank"]
		if !ok {
			continue
		}
		rankID, rankErr := parseIntArg(rankValue)
		if rankErr != nil {
			continue
		}
		if _, exists := rankDataMap["name"+strconv.Itoa(rankID)]; exists {
			setting["name"] = rankDataMap["name"+strconv.Itoa(rankID)]
		}
		if rankID == 1 {
			continue
		}
		for _, key := range []string{"canAdd", "canQuest", "canSlot", "canInfo", "canDel", "canDuty"} {
			if value, exists := rankDataMap[key+strconv.Itoa(rankID)]; exists {
				if parsed, parseErr := parseIntArg(value); parseErr == nil {
					setting[key] = parsed
				}
			}
		}
	}

	if err := h.guildService.UpdateGuildRankSettings(ctx.Context, guildItem.ID, characterID, settings); err != nil {
		return nil, guildError(err)
	}

	payload := map[string]interface{}{
		"gid":      guildItem.ID,
		"rankData": rankDataMap,
	}

	updatedGuild, _, guildErr := h.guildService.GetGuildByMemberForClient(ctx.Context, characterID)
	if guildErr == nil {
		h.broadcastGuild(updatedGuild, "onUpdateGuildRank", payload)
	}

	return payload, nil
}

func (h *Handler) UpdateGuildNotice(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	args = trimResponderArg(args)
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	if len(args) < 2 {
		return nil, pkgerrors.ErrInvalidArgs
	}

	guildID, err := parseInt64Arg(args[0])
	if err != nil {
		return nil, err
	}
	notice, _ := args[1].(string)

	if err := h.guildService.UpdateGuildInfo(ctx.Context, guildID, characterID, notice, ""); err != nil {
		return nil, guildError(err)
	}
	updatedGuild, err := h.guildService.GetGuildForClient(ctx.Context, guildID)
	if err != nil {
		return nil, guildError(err)
	}

	payload := h.guildInfoUpdateDTO(updatedGuild, 3)
	h.broadcastGuild(updatedGuild, "updateGuildInfo", payload)

	return payload, nil
}

func (h *Handler) ChangeGuildName(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	args = trimResponderArg(args)
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}

	name, _ := args[0].(string)
	if name == "" {
		return nil, pkgerrors.ErrInvalidInput
	}

	guildItem, _, err := h.guildService.GetGuildByMemberForClient(ctx.Context, characterID)
	if err != nil {
		return nil, guildError(err)
	}
	if guildItem == nil {
		return nil, pkgerrors.ErrNotFound
	}

	updatedGuild, err := h.guildService.UpdateGuildName(ctx.Context, guildItem.ID, characterID, name)
	if err != nil {
		return nil, guildError(err)
	}

	h.broadcastGuild(updatedGuild, "onChangeGuildName", name)
	if h.rtmpServer != nil {
		h.rtmpServer.BroadcastToAll("onChangeGuildName", name)
	}

	return name, nil
}

func (h *Handler) DelGuild(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}

	guildItem, _, err := h.guildService.GetGuildByMemberForClient(ctx.Context, characterID)
	if err != nil {
		return nil, guildError(err)
	}
	if guildItem == nil {
		return nil, pkgerrors.ErrNotFound
	}

	memberIDs := make([]int64, 0, len(guildItem.Members))
	for _, member := range guildItem.Members {
		if member == nil {
			continue
		}
		memberIDs = append(memberIDs, member.CharacterID)
	}

	if err := h.guildService.DisbandGuild(ctx.Context, guildItem.ID, characterID); err != nil {
		return nil, guildError(err)
	}

	if h.rtmpServer != nil {
		h.rtmpServer.BroadcastToAll("onDelGuild", guildItem.ID)
	}
	for _, memberID := range memberIDs {
		h.syncCharacterGuildMembership(ctx.Context, memberID, nil)
		h.sendContributionState(memberID, msgGuildLeaveStateApplied)
	}

	return guildItem.ID, nil
}
