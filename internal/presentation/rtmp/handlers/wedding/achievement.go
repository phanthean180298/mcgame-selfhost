// Open-sourced by BaoLT

package wedding

import "mcgame-server/internal/infrastructure/rtmp"

func (h *Handler) SetTally(tally rtmp.Tally) {
	h.tally = rtmp.NewCounter(tally)
}
