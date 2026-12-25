// Open-sourced by BaoLT

// The radar shows where a character of the world stands. Map 200 of the original data is no real map
// but the waiting place of bosses that are not on a map now, so whoever stands on a map that does
// not exist is not found and the radar stays in the bag.

package item

import (
	"sort"

	gamedatamodels "mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

const (
	radarTemplateID      = 1397
	radarMonthTemplateID = 1484
	radarWeekTemplateID  = 1615
	noteNotOnAnyMap      = "Mục tiêu hiện không có ở bản đồ nào."
)

var radarTemplateIDs = []int{radarTemplateID, radarMonthTemplateID, radarWeekTemplateID}

func (h *Handler) UseRadar(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	npcName, ok := firstStringArg(args)
	if !ok {
		return nil, nil
	}

	characterID, err := currentItemCharacterID(ctx)
	if err != nil {
		return nil, err
	}

	if h.gameData == nil {
		_ = ctx.Connection.SendCallback("onNpcPos", nil)
		return nil, nil
	}

	candidates := h.gameData.GetNPCsByName(npcName)
	if len(candidates) == 0 {
		_ = ctx.Connection.SendCallback("onNpcPos", nil)
		return nil, nil
	}

	currentMapID, _ := ctx.Connection.GetSceneInfo()
	chosen := pickRadarNPC(h.onRealMaps(candidates), currentMapID)
	if chosen == nil {
		_ = ctx.Connection.SendCallback("onSystemMidMsgOrNote", noteNotOnAnyMap)
		_ = ctx.Connection.SendCallback("onNpcPos", nil)
		return nil, nil
	}

	consumedItem, templateID, err := h.consumePreferredItem(ctx, characterID, radarTemplateIDs)
	if err != nil {
		return nil, err
	}
	if consumedItem == nil {
		_ = ctx.Connection.SendCallback("onNpcPos", nil)
		return nil, nil
	}

	h.sendConsumedItemCallback(ctx, consumedItem)

	payload := []map[string]interface{}{
		{
			"name":     chosen.Name,
			"mName":    h.gameData.GetMap(int(chosen.PosMapID)).Name,
			"posMapId": int(chosen.PosMapID),
			"posX":     int(chosen.PosX),
			"posY":     int(chosen.PosY),
		},
	}
	_ = ctx.Connection.SendCallback("onNpcPos", payload)

	h.logger.Info("UseRadar completed",
		zap.Int64("character_id", characterID),
		zap.String("npc_name", chosen.Name),
		zap.Int("npc_map_id", int(chosen.PosMapID)),
		zap.Int("template_id", templateID))

	return nil, nil
}

func (h *Handler) onRealMaps(npcs []*gamedatamodels.NpcTemplate) []*gamedatamodels.NpcTemplate {
	found := make([]*gamedatamodels.NpcTemplate, 0, len(npcs))
	for _, npc := range npcs {
		if h.gameData.GetMap(int(npc.PosMapID)) != nil {
			found = append(found, npc)
		}
	}
	return found
}

func pickRadarNPC(candidates []*gamedatamodels.NpcTemplate, currentMapID int) *gamedatamodels.NpcTemplate {
	if len(candidates) == 0 {
		return nil
	}
	sorted := make([]*gamedatamodels.NpcTemplate, len(candidates))
	copy(sorted, candidates)
	sort.Slice(sorted, func(i, j int) bool { return sorted[i].ID < sorted[j].ID })
	if currentMapID > 0 {
		for _, npc := range sorted {
			if int(npc.PosMapID) == currentMapID {
				return npc
			}
		}
	}
	return sorted[0]
}
