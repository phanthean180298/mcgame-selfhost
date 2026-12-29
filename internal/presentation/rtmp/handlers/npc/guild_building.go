// The people at the building places of the guild ground. The number of the place stands in the quest column of the person;
// what the place offers belongs to the guild handler.
package npc

import (
	"strconv"

	domainguild "mcgame-server/internal/domain/guild"
	"mcgame-server/internal/infrastructure/rtmp"
)

type GuildLand interface {
	OpenGuildPlace(ctx *rtmp.RPCContext, characterID int64, npcID, place int) error
	RunGuildPlace(ctx *rtmp.RPCContext, characterID int64, deed string) (bool, error)
}

func (h *Handler) SetGuildLand(land GuildLand) {
	h.guildLand = land
}

func (h *Handler) tryHandleGuildBuildingNPCClick(ctx *rtmp.RPCContext, characterID int64, npcID int) (bool, error) {
	if h.guildLand == nil || h.gameData == nil {
		return false, nil
	}
	person := h.gameData.GetNPC(npcID)
	if person == nil || int(person.PosMapID) != domainguild.LandMapID {
		return false, nil
	}
	place, err := strconv.Atoi(person.Qid)
	if err != nil || place <= 0 {
		return false, nil
	}
	return true, h.guildLand.OpenGuildPlace(ctx, characterID, npcID, place)
}
