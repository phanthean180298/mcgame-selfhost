// "Ác Linh Hiện Thế": the start of the event and its messages. A win pays only what the fight itself gives, since the
// original names a prize without an amount.
package activity

import (
	"context"

	"mcgame-server/internal/application/outbreak"
	"mcgame-server/internal/domain/eventplan"
)

type spiritStage struct{ raidStage }

func (s spiritStage) Opened() {
	s.rtmpServer.BroadcastToAll("onSystemMidMsg", eventplan.Fill(eventplan.Spirits, "Ác Linh Hiện Thế: Ác Linh đã phá phong ấn và chạy đến Cổ Đạo, {open}-{close} hãy thu phục chúng!"))
}

func (h *Handler) StartSpirits(ctx context.Context, spirits *outbreak.Raid) {
	h.addRaid(spirits, raidRule{won: func([]int64, outbreak.Monster) {}})
	go spirits.Run(ctx, spiritStage{raidStage{h, spirits}})
}
