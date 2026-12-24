// Open-sourced by BaoLT

// The wedding menu of "Tộc Trưởng Bối Tư" in Quyến Cố Thành is answered by the wedding handler.
package npc

import "mcgame-server/internal/infrastructure/rtmp"

const weddingNPC = 1493

type Wedding interface {
	ShowWeddingMenu(ctx *rtmp.RPCContext, npcID int) error
	ChooseWedding(ctx *rtmp.RPCContext, choice string) error
}

func (h *Handler) SetWedding(wedding Wedding) {
	h.wedding = wedding
}
