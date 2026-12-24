// The two NPC choices that open the panel of a loop quest that runs on its own.
package npc

import (
	"mcgame-server/internal/infrastructure/rtmp"
	"mcgame-server/internal/presentation/rtmp/handlers/quest"
)

const (
	practiceNPC      = 434
	divineNPC        = 929
	autoPracticeTask = 51
	autoDivineTask   = 52
)

func (h *Handler) openAutoLoop(ctx *rtmp.RPCContext, characterID int64, npcID, taskID int) error {
	view, err := h.questService.ViewAutoLoop(ctx.Context, characterID, taskID)
	if err != nil {
		return ctx.Connection.SendCallback("onNpcMsg", npcID, err.Error())
	}
	return ctx.Connection.SendCallback("initTaskSweepPanel", quest.AutoLoopPanel(view))
}
