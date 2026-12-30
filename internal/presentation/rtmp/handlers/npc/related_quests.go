// The quests of people whose click opens a menu of their own: the menu has a line for them, and that line opens the quest
// window of any other person.
package npc

import (
	"strconv"
	"strings"

	"mcgame-server/internal/infrastructure/rtmp"
)

const (
	relatedQuestsLabel  = "Nhiệm vụ liên quan"
	relatedQuestsPrefix = "related_quests_"
)

func relatedQuestsFunc(npcID int) string { return relatedQuestsPrefix + strconv.Itoa(npcID) }

func relatedQuestsNPC(funcID string) (int, bool) {
	text, found := strings.CutPrefix(funcID, relatedQuestsPrefix)
	if !found {
		return 0, false
	}
	npcID, err := strconv.Atoi(text)
	return npcID, err == nil && npcID > 0
}

func (h *Handler) showRelatedQuests(ctx *rtmp.RPCContext, characterID int64, npcID int) error {
	talk := h.buildNPCInteractionData(ctx.Context, characterID, npcID)
	loops, _ := talk.payload["loopInfo"].(map[string]interface{})
	if !talk.hasQuest && loops["flag"] != true {
		return ctx.Connection.SendCallback("onNpcMsg", npcID, "Hiện chưa có nhiệm vụ nào.")
	}
	return ctx.Connection.SendCallbackSync("npcFuncInit", talk.payload)
}
