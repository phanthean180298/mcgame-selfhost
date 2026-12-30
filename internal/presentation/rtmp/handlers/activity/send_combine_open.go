// "Sao Lấp Lánh" is open while activity 12 is enabled on the admin page. The button alone is not enough: a client can
// still ask for the bundles, so the list and the purchase look at the same switch.
package activity

import "context"

const (
	sendCombineActivityID = 12
	sendCombineMsgClosed  = "Sao Lấp Lánh đang tạm đóng"
)

func (h *Handler) isSendCombineOpen(ctx context.Context) (bool, error) {
	return h.startedActSvc.IsEnabled(ctx, sendCombineActivityID)
}
