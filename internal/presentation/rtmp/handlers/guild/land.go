// The guild ground: which buildings a member sees there and what the person at each place offers. Several guilds share
// the map, so every message about buildings goes only to the members who stand on it.
package guild

import (
	"context"
	"errors"
	"sort"
	"strconv"
	"strings"

	"mcgame-server/internal/domain/grant"
	domainguild "mcgame-server/internal/domain/guild"
	"mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	placeTitle = "Công trình bang hội"
	placeWords = "Mọi người hãy đến xây dựng"
	callLeader = "Hãy gọi bang chủ đến mở nhiệm vụ bang hội đi."
	notInGuild = "Bạn chưa gia nhập bang hội."
	underWork  = 1
	atRest     = 0
)

func (h *Handler) CreateGuildBuildings(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	if mapID, _ := ctx.Connection.GetSceneInfo(); mapID != domainguild.LandMapID || h.guildService == nil || h.gameData == nil {
		return []interface{}{}, nil
	}
	guildItem, err := h.guildService.GetGuildByMember(ctx.Context, characterID)
	if err != nil {
		return nil, guildError(err)
	}
	if guildItem == nil {
		return []interface{}{}, nil
	}
	buildings, err := h.guildService.Buildings(ctx.Context, guildItem.ID)
	if err != nil {
		return nil, err
	}
	rows := h.landRows(guildItem.ID, buildings)
	if err := ctx.Connection.SendCallback("onCreateGuildBuildings", rows); err != nil {
		return nil, err
	}
	for _, building := range buildings {
		if building.Target() > 0 {
			_ = ctx.Connection.SendCallback("setBuildNpcState", npcState(building.Place, underWork))
		}
	}
	return rows, nil
}

func (h *Handler) OpenGuildPlace(ctx *rtmp.RPCContext, characterID int64, npcID, place int) error {
	guildItem, member, building, err := h.placeOf(ctx.Context, characterID, place)
	if err != nil {
		return err
	}
	if guildItem == nil {
		return ctx.Connection.SendCallback("a", notInGuild)
	}
	ctx.Connection.SetLastGuildBuildContext(place, domainguild.LandMapID)
	leads := member != nil && member.IsLeader()
	if !leads && (building == nil || building.Target() == 0) {
		_ = ctx.Connection.SendCallback("onNpcMsg", npcID, callLeader)
	}
	return ctx.Connection.SendCallbackSync("onList", npcID, placeTitle, placeWords, h.placeOptions(building, leads))
}

func (h *Handler) RunGuildPlace(ctx *rtmp.RPCContext, characterID int64, deed string) (bool, error) {
	place, mapID := ctx.Connection.GetLastGuildBuildContext()
	if !isPlaceDeed(deed) || mapID != domainguild.LandMapID {
		return false, nil
	}
	guildItem, _, building, err := h.placeOf(ctx.Context, characterID, place)
	if err != nil {
		return true, err
	}
	if guildItem == nil {
		return true, ctx.Connection.SendCallback("a", notInGuild)
	}
	if building == nil {
		if deed == "startConstruction" {
			return true, ctx.Connection.SendCallback("onShowNewBuildManager", place)
		}
		return true, ctx.Connection.SendCallback("onShowExtInfo", place)
	}
	switch deed {
	case "buildInfo":
		return true, ctx.Connection.SendCallback("onShowBuildInfo", building.ID)
	case "buildProgress":
		return true, ctx.Connection.SendCallback("onShowBuildProgress", building.ID)
	case "upgradeBuild":
		return true, ctx.Connection.SendCallback("onShowUpgradeManager", building.ID)
	case "showGuildSkillPanel":
		payload, err := h.GetGuildPrivateSkillData(ctx, nil)
		if err != nil {
			return true, err
		}
		return true, ctx.Connection.SendCallback("onShowGuildSkillPanel", payload)
	case "showGuildWarehouse":
		return true, ctx.Connection.SendCallback("onShowGuildWarehouse", building.ID)
	case "showDonatePanel":
		return true, ctx.Connection.SendCallback("onShowDonatePanel", building.ID)
	}
	return true, nil
}

func isPlaceDeed(deed string) bool {
	switch deed {
	case "startConstruction", "buildInfo", "buildProgress", "upgradeBuild", "showGuildSkillPanel", "showGuildWarehouse", "showDonatePanel":
		return true
	}
	return false
}

func (h *Handler) placeOf(ctx context.Context, characterID int64, place int) (*domainguild.Guild, *domainguild.GuildMember, *domainguild.Building, error) {
	guildItem, err := h.guildService.GetGuildByMember(ctx, characterID)
	if err != nil || guildItem == nil {
		return nil, nil, nil, err
	}
	buildings, err := h.guildService.Buildings(ctx, guildItem.ID)
	if err != nil {
		return nil, nil, nil, err
	}
	for _, building := range buildings {
		if building.Place == place {
			return guildItem, memberOf(guildItem, characterID), &building, nil
		}
	}
	return guildItem, memberOf(guildItem, characterID), nil, nil
}

func (h *Handler) placeOptions(building *domainguild.Building, leads bool) []map[string]interface{} {
	options := []map[string]interface{}{}
	add := func(label, deed string) {
		options = append(options, map[string]interface{}{"label": label, "func": deed})
	}
	if building == nil {
		if leads {
			add("Bắt đầu xây", "startConstruction")
		}
		add("Thông tin công trình", "buildInfo")
		return options
	}
	template := h.gameData.GetBuilding(building.TID)
	if template != nil && !building.IsSite() {
		for _, deed := range []struct{ label, name string }{
			{"Kho bang", "showGuildWarehouse"}, {"Quyên góp", "showDonatePanel"}, {"Kỹ năng bang", "showGuildSkillPanel"},
		} {
			if strings.Contains(template.FuncScript, deed.name) {
				add(deed.label, deed.name)
			}
		}
	}
	if building.Target() > 0 {
		add("Tiến độ công trình", "buildProgress")
	} else if leads && h.hasNextLevel(template) {
		add("Thăng cấp", "upgradeBuild")
	}
	add("Thông tin công trình", "buildInfo")
	return options
}

func (h *Handler) hasNextLevel(template *models.BuildingTemplate) bool {
	if template == nil {
		return false
	}
	for _, other := range h.gameData.GetAllBuildings() {
		if other.CodeName == template.CodeName && int(other.Level) == int(template.Level)+1 {
			return true
		}
	}
	return false
}

func (h *Handler) landRows(guildID int64, buildings []domainguild.Building) []interface{} {
	byPlace := make(map[int]domainguild.Building, len(buildings))
	for _, building := range buildings {
		byPlace[building.Place] = building
	}
	positions := h.landPlaces()
	rows := make([]interface{}, 0, len(positions))
	for _, position := range positions {
		building, isTaken := byPlace[int(position.ID)]
		if isTaken {
			rows = append(rows, buildingRow(guildID, building, position))
			continue
		}
		rows = append(rows, map[string]interface{}{
			"posX": strconv.Itoa(int(position.PosX)), "posY": strconv.Itoa(int(position.PosY)), "posDir": strconv.Itoa(int(position.PosDir)),
			"layer": "0", "tid": strconv.Itoa(int(position.Tid)), "id": strconv.Itoa(int(position.ID)), "mid": strconv.Itoa(int(position.Mid)),
			"buildType": strconv.Itoa(int(position.BuildType)),
		})
	}
	return rows
}

func buildingRow(guildID int64, building domainguild.Building, position *models.ExtendPositionTemplate) map[string]interface{} {
	state := ""
	if building.Target() > 0 {
		state = strconv.Itoa(building.Target())
	}
	return map[string]interface{}{
		"id": strconv.FormatInt(building.ID, 10), "gid": strconv.FormatInt(guildID, 10), "mid": strconv.Itoa(domainguild.LandMapID),
		"extendId": strconv.Itoa(building.Place), "tid": strconv.Itoa(building.TID), "buildState": state, "layer": "1",
		"posX": strconv.Itoa(int(position.PosX)), "posY": strconv.Itoa(int(position.PosY)), "posDir": strconv.Itoa(int(position.PosDir)),
		"targetId": nil, "permission": "", "cid": nil, "time": building.CreatedAt.Format("2006-01-02 15:04:05"),
	}
}

func (h *Handler) landPlaces() []*models.ExtendPositionTemplate {
	places := []*models.ExtendPositionTemplate{}
	for _, position := range h.gameData.GetExtendPositionsByMapID(domainguild.LandMapID) {
		if position != nil {
			places = append(places, position)
		}
	}
	sort.Slice(places, func(i, j int) bool { return places[i].ID < places[j].ID })
	return places
}

func (h *Handler) rowOf(guildID int64, building domainguild.Building) map[string]interface{} {
	for _, position := range h.landPlaces() {
		if int(position.ID) == building.Place {
			return buildingRow(guildID, building, position)
		}
	}
	return nil
}

func npcState(place, state int) map[string]interface{} {
	return map[string]interface{}{"state": state, "eid": place}
}

func (h *Handler) broadcastLand(guildItem *domainguild.Guild, method string, args ...interface{}) {
	if h.rtmpServer == nil || guildItem == nil {
		return
	}
	for _, member := range guildItem.Members {
		if member == nil {
			continue
		}
		conn := h.rtmpServer.GetConnectionByCharacterID(strconv.FormatInt(member.CharacterID, 10))
		if conn == nil {
			continue
		}
		if mapID, _ := conn.GetSceneInfo(); mapID == domainguild.LandMapID {
			_ = conn.SendCallback(method, args...)
		}
	}
}

func memberOf(guildItem *domainguild.Guild, characterID int64) *domainguild.GuildMember {
	for _, member := range guildItem.Members {
		if member != nil && member.CharacterID == characterID {
			return member
		}
	}
	return nil
}

func (h *Handler) refuse(ctx *rtmp.RPCContext, err error) (interface{}, error) {
	words, isKnown := refusalWords(err)
	if !isKnown {
		return nil, err
	}
	return nil, ctx.Connection.SendCallback("a", words)
}

func refusalWords(err error) (string, bool) {
	var own grant.Refusal
	switch {
	case errors.As(err, &own):
		return own.Error(), true
	case errors.Is(err, grant.ErrTooPoor):
		return "Bạn không đủ tiền.", true
	case errors.Is(err, grant.ErrItemChanged):
		return "Vui lòng kiểm tra vật liệu và số lượng", true
	case errors.Is(err, grant.ErrOffline):
		return "Bạn hãy đăng nhập lại rồi thử lại.", true
	case pkgerrors.IsExpected(err):
		return err.Error(), true
	}
	return "", false
}
