// "Ác Linh Hiện Thế": the start of the event and its messages. A win pays only what the fight itself gives, since the
// original names a prize without an amount.
package activity

import (
	"context"

	"mcgame-server/internal/application/outbreak"
)

type spiritStage struct{ raidStage }

func (s spiritStage) Opened() {
	s.rtmpServer.BroadcastToAll("onSystemMidMsg", "Ác Linh Hiện Thế: Ác Linh đã phá phong ấn và chạy đến Cổ Đạo, 19:00-20:00 hãy thu phục chúng!")
}

func (h *Handler) StartSpirits(ctx context.Context, spirits *outbreak.Raid) {
	h.addRaid(spirits, raidRule{won: func([]int64, outbreak.Monster) {}})
	go spirits.Run(ctx, spiritStage{raidStage{h, spirits}})
}
