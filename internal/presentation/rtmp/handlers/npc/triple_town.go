// Open-sourced by BaoLT

// The menu of "Sứ Giả Tiêu Trừ" on the elimination map: the award of the event and the way out.
package npc

import "mcgame-server/internal/infrastructure/rtmp"

const (
	tripleNPC       = 2331
	tripleAwardFunc = "triple_award"
	tripleLeaveFunc = "triple_leave"
)

type TripleTown interface {
	TakeTripleAward(ctx *rtmp.RPCContext) error
	LeaveTripleTown(ctx *rtmp.RPCContext) error
}

func (h *Handler) SetTripleTown(triple TripleTown) {
	h.triple = triple
}

func (h *Handler) showTripleMenu(ctx *rtmp.RPCContext, npcID int) error {
	return ctx.Connection.SendCallbackSync("onList", npcID, "Sứ Giả Tiêu Trừ",
		"Chúc bạn chơi game vui vẻ. Nhớ đến gặp ta nhận thưởng sau khi kết thúc sự kiện nhé!",
		[]map[string]interface{}{
			{"label": "Nhận thưởng", "func": tripleAwardFunc},
			{"label": "Rời khỏi", "func": tripleLeaveFunc},
		})
}

func (h *Handler) chooseTriple(ctx *rtmp.RPCContext, choice string) error {
	switch choice {
	case tripleAwardFunc:
		return h.triple.TakeTripleAward(ctx)
	case tripleLeaveFunc:
		return h.triple.LeaveTripleTown(ctx)
	default:
		return nil
	}
}
