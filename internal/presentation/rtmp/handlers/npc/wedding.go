// Open-sourced by BaoLT

// The wedding menu is answered by the wedding handler. "Tộc Trưởng Bối Tư" stands on a map that the data does not have, so
// "Quản Lý Lễ Đường" of Quyến Cố Thành, who has no menu of his own, offers the same one.
package npc

import "mcgame-server/internal/infrastructure/rtmp"

const (
	weddingNPC     = 1493
	weddingHallNPC = 1281
)

func isWeddingNPC(npcID int) bool { return npcID == weddingNPC || npcID == weddingHallNPC }

type Wedding interface {
	ShowWeddingMenu(ctx *rtmp.RPCContext, npcID int) error
	ChooseWedding(ctx *rtmp.RPCContext, choice string) error
}

func (h *Handler) SetWedding(wedding Wedding) {
	h.wedding = wedding
}
