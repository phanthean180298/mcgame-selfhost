// Open-sourced by BaoLT

// Rules an NPC reads out: its own service text from the game data, or a short summary of the rules the
// server runs.
package npc

import "mcgame-server/internal/infrastructure/rtmp"

const secretRealmGuide = `1. Tung xí ngầu để đi trên bàn cờ, mỗi ngày có 10 Xí Ngầu Thường và 2 Xí Ngầu May Mắn miễn phí.
2. Xí Ngầu May Mắn cho phép tự chọn số bước đi. Mỗi ngày có thể mua thêm tối đa 50 Xí Ngầu.
3. Đạp trúng bẫy sẽ bất động 5 phút, thua trận sẽ ở lại 2 phút, có thể nhờ bạn bè giải cứu.
4. Xếp hạng điểm và xếp hạng tốc độ tính theo tuần.`

func (h *Handler) showNPCRules(ctx *rtmp.RPCContext, npcID int) error {
	text := "Hiện chưa có quy tắc."
	if h.gameData != nil {
		if npc := h.gameData.GetNPC(npcID); npc != nil && npc.OnServiceText != "" {
			text = npc.OnServiceText
		}
	}
	return ctx.Connection.SendCallback("onNpcMsg", npcID, text)
}
