// Building on the guild ground: begin, call off, finish, and research at the academy. Only the leader may.
package guild

import (
	"fmt"

	domainguild "mcgame-server/internal/domain/guild"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	modeUpgrade  = 1
	modeCreate   = 2
	chatOfGuild  = 2
	noUpdateType = 0
)

func (h *Handler) ConstructBuild(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	args = trimResponderArg(args)
	guildItem, characterID, err := h.ownGuild(ctx)
	if err != nil {
		return h.refuse(ctx, err)
	}
	if len(args) < 3 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	where, whereErr := parseInt64Arg(args[0])
	tid, tidErr := parseIntArg(args[1])
	mode, modeErr := parseIntArg(args[2])
	if whereErr != nil || tidErr != nil || modeErr != nil || (mode != modeCreate && mode != modeUpgrade) {
		return nil, pkgerrors.ErrInvalidInput
	}
	place := int(where)
	if mode == modeUpgrade {
		building, err := h.buildingByID(ctx, guildItem.ID, where)
		if err != nil {
			return nil, err
		}
		place = building.Place
	}
	buildingID, err := h.guildService.StartBuilding(ctx.Context, guildItem.ID, characterID, place, tid, mode == modeCreate)
	if err != nil {
		return h.refuse(ctx, err)
	}
	building, err := h.buildingByID(ctx, guildItem.ID, buildingID)
	if err != nil {
		return nil, err
	}
	row := h.rowOf(guildItem.ID, *building)
	if mode == modeCreate {
		h.broadcastLand(guildItem, "onCreateBuild", row)
	} else {
		h.broadcastLand(guildItem, "reloadBuild", row)
	}
	h.broadcastLand(guildItem, "setBuildNpcState", npcState(place, underWork))
	h.sayToGuild(ctx, guildItem, characterID, fmt.Sprintf("Bắt đầu xây dựng %s, các thành viên ai có tiền góp tiền, ai có sức góp sức.", h.buildingName(tid)))
	return row, nil
}

func (h *Handler) ResetConstruction(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	guildItem, characterID, buildingID, err := h.buildingCall(ctx, args)
	if err != nil {
		return h.refuse(ctx, err)
	}
	place, err := h.guildService.CancelBuilding(ctx.Context, guildItem.ID, characterID, buildingID)
	if err != nil {
		return h.refuse(ctx, err)
	}
	h.broadcastLand(guildItem, "onCancelUpgrade", map[string]interface{}{"bid": buildingID})
	h.broadcastLand(guildItem, "setBuildNpcState", npcState(place, atRest))
	h.redrawLand(ctx, guildItem)
	return map[string]interface{}{"success": true}, nil
}

func (h *Handler) FinishConstruction(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	guildItem, characterID, buildingID, err := h.buildingCall(ctx, args)
	if err != nil {
		return h.refuse(ctx, err)
	}
	stored, err := h.guildService.StoreSlots(ctx.Context, guildItem.ID)
	if err != nil {
		return nil, err
	}
	done, err := h.guildService.FinishBuilding(ctx.Context, guildItem.ID, characterID, buildingID)
	if err != nil {
		return h.refuse(ctx, err)
	}
	building, err := h.buildingByID(ctx, guildItem.ID, buildingID)
	if err != nil {
		return nil, err
	}
	row := h.rowOf(guildItem.ID, *building)
	h.broadcastLand(guildItem, "reloadBuild", row)
	h.broadcastLand(guildItem, "setBuildNpcState", npcState(done.Place, atRest))
	h.broadcastGuild(guildItem, "onConstructionSuccess", map[string]interface{}{"bid": done.TID})
	h.tellGuildNumbers(ctx, guildItem.ID)
	h.tellStoreChanges(ctx, guildItem, stored)
	return row, nil
}

func (h *Handler) DevelopSkill(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	args = trimResponderArg(args)
	guildItem, characterID, err := h.ownGuild(ctx)
	if err != nil {
		return h.refuse(ctx, err)
	}
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	request, ok := args[0].(map[string]interface{})
	if !ok {
		return nil, pkgerrors.ErrInvalidInput
	}
	skillID, err := parseIntArg(request["sid"])
	if err != nil {
		return nil, err
	}
	if err := h.guildService.DevelopSkill(ctx.Context, guildItem.ID, characterID, skillID); err != nil {
		return h.refuse(ctx, err)
	}
	opened, err := h.guildService.GetGuildSkillData(ctx.Context, guildItem.ID)
	if err != nil {
		return nil, err
	}
	payload := map[string]interface{}{"gid": guildItem.ID, "sid": skillID, "skillDevData": h.filteredSkillDevData(opened)}
	h.broadcastGuild(guildItem, "onGuildSkillDeveloped", payload)
	h.tellGuildNumbers(ctx, guildItem.ID)
	return payload, nil
}

func (h *Handler) ownGuild(ctx *rtmp.RPCContext) (*domainguild.Guild, int64, error) {
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, 0, err
	}
	if h.guildService == nil || h.gameData == nil {
		return nil, 0, pkgerrors.ErrSystemError
	}
	guildItem, err := h.guildService.GetGuildByMember(ctx.Context, characterID)
	if err != nil {
		return nil, 0, err
	}
	if guildItem == nil {
		return nil, 0, pkgerrors.Refusal(notInGuild)
	}
	return guildItem, characterID, nil
}

func (h *Handler) buildingCall(ctx *rtmp.RPCContext, args []interface{}) (*domainguild.Guild, int64, int64, error) {
	args = trimResponderArg(args)
	if len(args) < 1 {
		return nil, 0, 0, pkgerrors.ErrInvalidArgs
	}
	buildingID, err := parseInt64Arg(args[0])
	if err != nil {
		return nil, 0, 0, err
	}
	guildItem, characterID, err := h.ownGuild(ctx)
	return guildItem, characterID, buildingID, err
}

func (h *Handler) buildingByID(ctx *rtmp.RPCContext, guildID, buildingID int64) (*domainguild.Building, error) {
	buildings, err := h.guildService.Buildings(ctx.Context, guildID)
	if err != nil {
		return nil, err
	}
	for _, building := range buildings {
		if building.ID == buildingID {
			return &building, nil
		}
	}
	return nil, pkgerrors.ErrNotFound
}

func (h *Handler) buildingName(tid int) string {
	if template := h.gameData.GetBuilding(tid); template != nil {
		return template.Name
	}
	return ""
}

func (h *Handler) redrawLand(ctx *rtmp.RPCContext, guildItem *domainguild.Guild) {
	buildings, err := h.guildService.Buildings(ctx.Context, guildItem.ID)
	if err != nil {
		h.logger.Warn("guild ground not drawn again", zap.Int64("guild_id", guildItem.ID), zap.Error(err))
		return
	}
	h.broadcastLand(guildItem, "onCreateGuildBuildings", h.landRows(guildItem.ID, buildings))
}

func (h *Handler) tellGuildNumbers(ctx *rtmp.RPCContext, guildID int64) {
	guildItem, err := h.guildService.GetGuildForClient(ctx.Context, guildID)
	if err != nil {
		h.logger.Warn("guild numbers not told", zap.Int64("guild_id", guildID), zap.Error(err))
		return
	}
	numbers := h.guildInfoUpdateDTO(guildItem, noUpdateType)
	delete(numbers, "updateType")
	h.broadcastGuild(guildItem, "onGuildPropertyRefresh", numbers)
}

func (h *Handler) sayToGuild(ctx *rtmp.RPCContext, guildItem *domainguild.Guild, characterID int64, words string) {
	name := ""
	if member := memberOf(guildItem, characterID); member != nil {
		name = member.CharacterName
	}
	h.broadcastGuild(guildItem, "onSay", map[string]interface{}{
		"id": characterID, "name": name, "guildName": guildItem.Name, "type": chatOfGuild,
		"channelId": ctx.Connection.GetChannelID(), "pmLevel": 0, "footle": false, "msg": words,
	})
}
