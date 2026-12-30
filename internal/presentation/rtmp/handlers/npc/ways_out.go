// Ways back to the city from the two maps of the guilds that have no gate: the person "Đông Huyền Thành" on the guild
// ground, and the doctor of the guild battlefield, who also heals.
package npc

import "mcgame-server/internal/infrastructure/rtmp"

const (
	homeCity       = 9
	guildGroundNPC = 1106
	warDoctorNPC   = 388
	leaveWarFunc   = "leave_guild_war"
)

func (h *Handler) tryHandleWayOut(ctx *rtmp.RPCContext, characterID int64, npcID int) (bool, error) {
	switch npcID {
	case guildGroundNPC:
		return true, h.teleportToMap(ctx, characterID, homeCity)
	case warDoctorNPC:
		return true, ctx.Connection.SendCallbackSync("onList", npcID, "Y Sĩ Chiến Trường", "Cần cấp cứu hãy mau đến tìm ta!",
			[]map[string]interface{}{
				{"label": "Trị liệu", "func": npcInteractionFuncID(npcID)},
				{"label": "Rời chiến trường", "func": leaveWarFunc},
			})
	}
	return false, nil
}
